// Función serverless: recibe texto que el usuario YA copió a mano de una página
// (Ctrl+A / Ctrl+C hecho por él, no un fetch nuestro) y usa Claude para extraer
// los campos estructurados de la propiedad. Misma clave secreta que generar-copy.js.
//
// TÍTULO: si lo pegado es el HTML de una página de RE/MAX Connect (que es lo
// que manda el panel cuando se usa "Traer datos del link"), el título se toma
// del campo `listingtitle_es` de esa página y NO de lo que devuelve el modelo.
// El <title> y el og:title de esas páginas vienen en inglés, así que el modelo
// copiaba el inglés; el campo correcto trae el español que escribió el agente.
// Ver lib/tituloRemax.js. Para un pegado manual que no sea de RE/MAX, el
// título sigue saliendo del modelo (y el prompt le pide español).

import { tituloEsDesdeHtml, informationDesdeHtml } from '../lib/tituloRemax.js';
import { limpiarTitulo } from '../revisar-ficha.js';
import { exigirSesion } from '../lib/sesionPanel.js';
import {
    MODELO_COPY, PRECIO_INPUT_POR_TOKEN, PRECIO_OUTPUT_POR_TOKEN,
    datosDeInformation, generarCopyVenta, costoDeUso, textoDeRespuesta,
} from '../lib/fichaRemax.js';

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SUPA_KEY = 'sb_publishable_EWNNEWfk4DjuIGwkrbtx4g_PFMtzhSv';

async function registrarUso(inputTokens, outputTokens, uso) {
    const costo = uso
        ? costoDeUso(uso)
        : inputTokens * PRECIO_INPUT_POR_TOKEN + outputTokens * PRECIO_OUTPUT_POR_TOKEN;
    try {
        await fetch(`${SUPA_URL}/rest/v1/uso_ia`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}`, Prefer: 'return=minimal' },
            body: JSON.stringify({ input_tokens: inputTokens, output_tokens: outputTokens, costo_estimado: costo }),
        });
    } catch (e) {
        console.error('No se pudo registrar el uso de IA:', e);
    }
}

const CATEGORIAS_VALIDAS = ['Vivienda Residencial', 'RE/MAX Exclusive (Lujo)', 'Comercial / Industrial', 'Proyectos y Desarrollos'];

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.status(405).json({ error: 'Método no permitido' });
        return;
    }

    // Solo el panel. Sin esto, cualquiera que supiera la dirección podía
    // disparar esta función -- ver lib/sesionPanel.js.
    if (!(await exigirSesion(req, res))) return;

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
        res.status(500).json({ error: 'Falta configurar ANTHROPIC_API_KEY en Vercel' });
        return;
    }

    const { texto } = req.body || {};
    if (!texto || texto.trim().length < 20) {
        res.status(400).json({ error: 'Pegá el texto completo del listado primero.' });
        return;
    }

    try {
        const resp = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
                model: MODELO_COPY,
                // 800 era suficiente cuando la descripcion se pedia resumida en
                // 1-2 oraciones. Ahora se pide completa, y los modelos actuales
                // razonan antes de responder: ese razonamiento se cobra como
                // salida y sale del mismo presupuesto.
                max_tokens: 8000,
                system: `Extraés datos de un listado inmobiliario a partir de texto pegado por el usuario (copiado por él de una página web). ` +
                    `Respondé ÚNICAMENTE con un objeto JSON válido, sin texto adicional ni markdown, con estas claves exactas: ` +
                    `titulo (string), precio (string, con símbolo $ si corresponde), ubicacion (string), categoria (una de: ${CATEGORIAS_VALIDAS.join(' | ')}), ` +
                    `habitaciones (string o null), banos (string o null), m2 (string o null), `
                    + `descripcion (string: el texto COMPLETO de la descripcion del listado, tal cual, SIN resumir ni recortar — es la materia prima del texto de venta, `
                    + `asi que si se resume se pierden medidas, distancias, amenidades y estado legal), ` +
                    `tipo_contrato ("venta" o "alquiler", default "venta"), tipo_propiedad_detalle (string o null, ej "Casa", "Apartamento", "Lote/Terreno"), ` +
                    `id_externo (string o null, el código/ID interno del listado si aparece), tamano_lote (string o null), tamano_construccion (string o null), ` +
                    `latitud (número o null), longitud (número o null), tour_virtual_url (string o null), video_url (string o null), ` +
                    `fecha_publicacion (string ISO "YYYY-MM-DD" o null — la fecha en que se publicó el listado, ej. de "Publicado: septiembre 03, 2026" → "2026-09-03"), ` +
                    `garage (boolean), hoa (boolean, si tiene cuota de mantenimiento/asociación), comunidad_cerrada (boolean), propiedad_nueva (boolean), ` +
                    `IMPORTANTE: el titulo va SIEMPRE en español — si el listado está en inglés, traducilo (ej. "HOUSE FOR SALE IN ATACO" -> ` +
                    `"Casa en venta en Ataco"). Nunca lo dejes en MAYÚSCULAS SOSTENIDAS ni termines el titulo con punto. ` +
                    `IMPORTANTE: nunca incluyas nombre de agente, oficina, email o teléfono del agente aunque aparezcan en el texto — no son relevantes para esta extracción. ` +
                    `Si un dato no aparece en el texto, usá null o false según corresponda. No inventes datos.`,
                messages: [{ role: 'user', content: texto.slice(0, 8000) }],
            }),
        });

        if (!resp.ok) {
            const errBody = await resp.text();
            res.status(502).json({ error: 'Error de la API de Claude: ' + errBody });
            return;
        }

        const data = await resp.json();
        // Con el razonamiento siempre activo, `content[0]` puede ser el
        // bloque de thinking y no tener `.text`: hay que juntar los bloques
        // de texto. Leyendo solo el primero esto fallaba a veces sí y a
        // veces no, segun si el modelo razono -- ver lib/fichaRemax.js.
        const textoRespuesta = textoDeRespuesta(data);
        const jsonLimpio = textoRespuesta.replace(/^```(json)?/i, '').replace(/```$/, '').trim();

        let extraido;
        try {
            extraido = JSON.parse(jsonLimpio);
        } catch (e) {
            // El motivo, no solo "no se pudo": un mensaje que no distingue
            // entre "se corto a la mitad" y "respondio otra cosa" obliga a
            // adivinar, y asi se perdio una tarde con este mismo error.
            const motivo = !textoRespuesta
                ? (data.stop_reason === 'max_tokens'
                    ? 'la respuesta se cortó antes de terminar'
                    : 'Claude no devolvió texto')
                : 'Claude respondió algo que no es JSON';
            res.status(502).json({
                error: `No se pudieron extraer los datos: ${motivo}. Probá de nuevo; si vuelve a pasar, avisale a Claude.`,
            });
            return;
        }

        if (data.usage) {
            await registrarUso(data.usage.input_tokens || 0, data.usage.output_tokens || 0, data.usage);
        }

        // El título en español del propio listado le gana al del modelo: es el
        // que escribió el agente, no una traducción. Solo aparece cuando lo
        // pegado es el HTML de RE/MAX Connect; si no está, se deja el extraído.
        const tituloEs = tituloEsDesdeHtml(texto);
        if (tituloEs) extraido.titulo = tituloEs;
        // Misma limpieza que el panel aplica al guardar (ver revisar-ficha.js).
        if (extraido.titulo) extraido.titulo = limpiarTitulo(extraido.titulo);

        // Cuando lo pegado es el HTML de RE/MAX, los datos duros se leen del
        // bloque `var information` en vez de confiar en lo que entendió el
        // modelo: ahí están exactos y con nombre propio (`bedroomstotal`,
        // `garagespaces`, `stories`, `yearbuilt`). El modelo los lee de la
        // página renderizada y se le pueden escapar.
        const info = informationDesdeHtml(texto);
        if (info) Object.assign(extraido, datosDeInformation(info));

        // El texto de venta se arma con el prompt compartido, el mismo que usa
        // la importación de selecciones (lib/fichaRemax.js). Antes salía de
        // este mismo JSON pidiendo "3-5 oraciones", y por eso las fichas
        // quedaban cortas.
        const copy = await generarCopyVenta(
            { ...extraido, descripcion_original: extraido.descripcion },
            info,
            apiKey,
        );
        if (copy.texto) {
            extraido.copy_venta = copy.texto;
            if (copy.uso) await registrarUso(0, 0, copy.uso);
        } else {
            // Sin texto de venta la ficha cae a `descripcion_original`, que es
            // la descripción completa del listado: queda larga, solo sin
            // secciones. Se avisa para que Walter lo sepa y pueda reintentar.
            console.error('extraer-datos: no se pudo generar el copy:', copy.error);
            extraido.aviso_copy = 'No se pudo generar el texto de venta con secciones ('
                + copy.error + '). Se guarda la descripción completa del listado.';
        }

        res.status(200).json({ datos: extraido });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
}
