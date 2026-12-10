// Función serverless de Vercel: redacta el copy de venta con Claude.
// La API key vive SOLO como variable de entorno en Vercel (ANTHROPIC_API_KEY),
// nunca en el código ni en el navegador.
import { exigirSesion } from '../lib/sesionPanel.js';
import {
    MODELO_COPY, PRECIO_INPUT_POR_TOKEN, PRECIO_OUTPUT_POR_TOKEN, costoDeUso,
} from '../lib/fichaRemax.js';
import { estadoDelRelleno, rehacerUna } from '../lib/rellenarFichas.js';

// Una llamada al modelo con una ficha larga puede tardar medio minuto, y el
// relleno hace una por pedido. Sin esto, Vercel corta a los 10 segundos.
export const config = { maxDuration: 60 };

const MAX_DESCRIPCION = 8000; // caracteres de descripcion_original que se le mandan a Claude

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

    // ------------------------------------------------------------
    //  Modo relleno: rehacer las fichas que quedaron cortas.
    //  Va en ESTA función y no en una nueva porque Vercel Hobby topa en 12
    //  funciones y ya estamos en 12 (ver CLAUDE.md). Pasarse rompe el build
    //  sin dar error: el sitio sigue sirviendo el deploy anterior.
    // ------------------------------------------------------------
    const modo = (req.body || {}).modo;
    if (modo === 'estado_relleno' || modo === 'rehacer_una') {
        const cabecera = req.headers.authorization || req.headers.Authorization || '';
        const token = String(cabecera).replace(/^Bearer\s+/i, '').trim();
        // Las que ya fallaron en esta corrida. Sin esto, una propiedad que
        // falla siempre vuelve a salir primera y el relleno gira sobre ella
        // sin llegar nunca a las demas.
        const saltar = Array.isArray((req.body || {}).saltar) ? req.body.saltar : [];
        try {
            const estado = await estadoDelRelleno(token, saltar);
            if (modo === 'estado_relleno') {
                res.status(200).json({
                    faltan: estado.pendientes.length,
                    sin_texto: estado.sinTexto,
                    ya_hechas: estado.yaHechas,
                    no_se_pudieron: estado.noSePudieron,
                    total_con_link: estado.total,
                    siguiente: estado.pendientes.length
                        ? (estado.pendientes[0].titulo || estado.pendientes[0].slug)
                        : null,
                });
                return;
            }
            if (!estado.pendientes.length) {
                res.status(200).json({ terminado: true, faltan: 0, ya_hechas: estado.yaHechas });
                return;
            }
            const resultado = await rehacerUna(estado.pendientes[0], token, apiKey);
            if (resultado.ok && resultado.uso) await registrarUso(0, 0, resultado.uso);
            res.status(200).json({
                terminado: false,
                faltan: estado.pendientes.length - (resultado.ok ? 1 : 0),
                sin_texto: estado.sinTexto,
                ya_hechas: estado.yaHechas,
                no_se_pudieron: estado.noSePudieron,
                resultado,
            });
            return;
        } catch (e) {
            res.status(502).json({ error: e.message });
            return;
        }
    }

    const {
        tipo, titulo, precio, ubicacion, categoria, habitaciones, banos, m2,
        descripcion_original: descripcionCruda,
        nombre, aliado, inversion_total, cuota_franquicia, regalias, retorno_estimado,
        espacio_requerido, unidades_actuales, anos_en_mercado, territorios_disponibles,
    } = req.body || {};

    // La descripción original la pega el usuario y se le manda entera a
    // Claude: lo que entra es lo que se paga. Un listado de RE/MAX largo
    // no pasa de unos 2.000 caracteres, así que 8.000 es holgado y a la vez
    // pone techo a lo que puede costar un solo pedido.
    const descripcion_original = String(descripcionCruda || '').slice(0, MAX_DESCRIPCION);

    const esFranquicia = tipo === 'franquicia';
    if (esFranquicia ? !nombre : !titulo) {
        res.status(400).json({ error: esFranquicia ? 'Falta el nombre de la franquicia' : 'Falta el título de la propiedad' });
        return;
    }

    const datos = esFranquicia
        ? [
            `Nombre de la franquicia: ${nombre}`,
            aliado ? `Aliado/representante: ${aliado}` : '',
            categoria ? `Rubro: ${categoria}` : '',
            inversion_total ? `Inversión total: ${inversion_total}` : '',
            cuota_franquicia ? `Cuota de franquicia: ${cuota_franquicia}` : '',
            regalias ? `Regalías: ${regalias}` : '',
            retorno_estimado ? `Retorno estimado: ${retorno_estimado}` : '',
            espacio_requerido ? `Espacio requerido: ${espacio_requerido}` : '',
            unidades_actuales ? `Unidades actuales en operación: ${unidades_actuales}` : '',
            anos_en_mercado ? `Años en el mercado: ${anos_en_mercado}` : '',
            territorios_disponibles ? `Territorios disponibles: ${territorios_disponibles}` : '',
            descripcion_original ? `Descripción original: ${descripcion_original}` : '',
        ].filter(Boolean).join('\n')
        : [
            `Título: ${titulo}`,
            precio ? `Precio: ${precio}` : '',
            ubicacion ? `Ubicación: ${ubicacion}` : '',
            categoria ? `Categoría: ${categoria}` : '',
            habitaciones ? `Habitaciones: ${habitaciones}` : '',
            banos ? `Baños: ${banos}` : '',
            m2 ? `Metros cuadrados: ${m2}` : '',
            descripcion_original ? `Descripción original del listado: ${descripcion_original}` : '',
        ].filter(Boolean).join('\n');

    const systemPropiedad = 'Sos un redactor inmobiliario en El Salvador para RE/MAX Elite. Escribís copy de venta persuasivo, profesional y breve (3-5 oraciones) en español, con intención de venta clara y una llamada a la acción al final. ' +
        'Respetá siempre los datos de referencia que te dan (precio, ubicación, características) — nunca inventes ni cambies un dato. ' +
        'Sí podés (y debés) variar la redacción, el orden y el enfoque respecto al texto original para que se lea mejor y más persuasivo, en vez de copiarlo literal. ' +
        'Texto plano únicamente: sin emojis, sin markdown (nada de #, **, guiones de lista ni encabezados) — va a pegarse tal cual en Marketplace y en el sitio web.';

    const systemFranquicia = 'Sos un redactor especializado en oportunidades de franquicia en El Salvador. Escribís copy de venta persuasivo, profesional y breve (3-5 oraciones) en español, dirigido a un inversionista que evalúa abrir una franquicia. ' +
        'Destacá el respaldo de marca, la rentabilidad y el soporte que recibe el franquiciado, con una llamada a la acción clara al final. ' +
        'Respetá siempre los datos de referencia que te dan (inversión, regalías, retorno, unidades existentes) — nunca inventes ni cambies un dato. ' +
        'Texto plano únicamente: sin emojis, sin markdown (nada de #, **, guiones de lista ni encabezados) — va a pegarse tal cual en el sitio web.';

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
                // 300 alcanzaba con Haiku, que no razonaba antes de responder.
                // Los modelos actuales piensan de fábrica y ese razonamiento se
                // cobra como salida y sale del mismo presupuesto: con 300 la
                // respuesta vuelve vacía.
                max_tokens: 4000,
                system: esFranquicia ? systemFranquicia : systemPropiedad,
                messages: [{ role: 'user', content: `Redactá el copy de venta para ${esFranquicia ? 'esta franquicia' : 'esta propiedad'}:\n\n${datos}` }],
            }),
        });

        if (!resp.ok) {
            const errBody = await resp.text();
            res.status(502).json({ error: 'Error de la API de Claude: ' + errBody });
            return;
        }

        const data = await resp.json();
        // Con thinking activado la respuesta trae bloques de varios tipos, no
        // solo texto: `content[0]` puede ser el razonamiento y venir vacío.
        const copy = (data.content || [])
            .filter((b) => b && b.type === 'text')
            .map((b) => b.text)
            .join('')
            .trim();

        if (data.usage) await registrarUso(0, 0, data.usage);

        res.status(200).json({ copy });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
}
