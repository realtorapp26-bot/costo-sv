import { useState } from 'react';
import type { Propiedad } from '../lib/types';
import type { PropiedadCampos } from '../lib/queries';
import { useCreatePropiedad, useGuardarContacto } from '../lib/queries';
import { armarBorradorDesdeTexto, traerDetalle, traerHtml, traerSeleccion } from '../lib/importar';
import { Button, Card, inputClass } from '../components/ui';

interface Fila {
  id: string;
  titulo: string;
  estado: 'espera' | 'trabajando' | 'lista' | 'error';
  detalle: string;
}

const ICONO: Record<Fila['estado'], string> = {
  espera: 'far fa-circle text-slate-300',
  trabajando: 'fas fa-spinner fa-spin text-gold',
  lista: 'fas fa-circle-check text-emerald-600',
  error: 'fas fa-triangle-exclamation text-amber-600',
};

// "Extraer desde un link" y "Subir selección completa" -- mismos endpoints
// de servidor que ya usa el panel clásico (api/traer-html, api/extraer-datos,
// api/traer-seleccion). El primero arma un borrador y lo pasa al formulario
// de propiedad para que Walter revise antes de guardar; el segundo sube
// todo de una, sin revisión (igual que en el panel clásico).
export function ImportarPropiedad({
  propiedadesExistentes,
  onBorrador,
}: {
  propiedadesExistentes: Propiedad[];
  onBorrador: (campos: Partial<PropiedadCampos>) => void;
}) {
  const crear = useCreatePropiedad();
  const guardarContacto = useGuardarContacto();
  const [filas, setFilas] = useState<Fila[]>([]);
  const [resumen, setResumen] = useState<string | null>(null);

  const [linkUno, setLinkUno] = useState('');
  const [trayendoUno, setTrayendoUno] = useState(false);

  const [linkSeleccion, setLinkSeleccion] = useState('');
  const [trayendoSeleccion, setTrayendoSeleccion] = useState<string | null>(null);

  async function traerDesdeLink() {
    const url = linkUno.trim();
    if (!url) {
      alert('Pegá primero el link del listado.');
      return;
    }
    setTrayendoUno(true);
    try {
      const html = await traerHtml(url);
      const borrador = await armarBorradorDesdeTexto(html);
      if (!borrador.link_referencia) borrador.link_referencia = url;

      // El importador de lote ya salteaba los repetidos; este no revisaba
      // nada, y así el terreno de Lourdes quedó subido dos veces. Se avisa
      // ANTES de abrir el formulario, cuando todavía no se guardó nada.
      const repetida = propiedadesExistentes.find(
        (p) =>
          (borrador.id_externo && p.id_externo === borrador.id_externo) ||
          (p.link_referencia && p.link_referencia === borrador.link_referencia),
      );
      if (repetida) {
        const seguir = window.confirm(
          'Esta propiedad ya está cargada:\n\n' +
            `"${repetida.titulo}"\n` +
            `ID de RE/MAX: ${repetida.id_externo || '—'}\n` +
            (repetida.publicada ? 'Está publicada en el sitio.\n' : 'Está oculta.\n') +
            '\nSi la guardás de nuevo vas a tener la misma propiedad dos veces.' +
            '\n\n¿Abrir el formulario igual?',
        );
        if (!seguir) {
          setLinkUno('');
          return;
        }
      }

      onBorrador(borrador);
      setLinkUno('');
    } catch (ex) {
      alert((ex as Error).message || 'No se pudo traer el listado.');
    } finally {
      setTrayendoUno(false);
    }
  }

  async function subirSeleccionCompleta() {
    const url = linkSeleccion.trim();
    if (!url) {
      alert('Pegá primero el link de la selección.');
      return;
    }
    setTrayendoSeleccion('Leyendo la selección...');
    setFilas([]);
    setResumen(null);
    try {
      const traidas = await traerSeleccion(url);
      const existentes = new Set(propiedadesExistentes.map((p) => p.id_externo).filter(Boolean));
      const nuevas = traidas.filter((p) => !existentes.has(p.id_externo));
      const saltadas = traidas.length - nuevas.length;
      setFilas(nuevas.map((p) => ({ id: p.id_externo, titulo: p.titulo, estado: 'espera', detalle: 'En espera' })));
      const marcar = (id: string, cambio: Partial<Fila>) =>
        setFilas((fs) => fs.map((f) => (f.id === id ? { ...f, ...cambio } : f)));

      let subidas = 0;
      let ocultas = 0;
      let siguiente = 0;
      let hechas = 0;
      setTrayendoSeleccion(`0 de ${nuevas.length}`);

      async function trabajar() {
        while (siguiente < nuevas.length) {
          const base = nuevas[siguiente++];
          marcar(base.id_externo, { estado: 'trabajando', detalle: 'Trayendo fotos, descripción y agente...' });
          try {
            const p = await traerDetalle(base);
            const id = await crear.mutateAsync({
              orden: null,
              publicada: !p.falloTexto,
              captacion_propia: false,
              titulo: p.titulo,
              precio: p.precio || 'Precio a consultar',
              ubicacion: p.ubicacion,
              categoria: p.categoria,
              tipo_contrato: p.tipo_contrato,
              tipo_propiedad_detalle: p.tipo_propiedad_detalle,
              habitaciones: p.habitaciones,
              banos: p.banos,
              m2: null,
              tamano_lote: p.tamano_lote,
              tamano_construccion: p.tamano_construccion,
              latitud: p.latitud,
              longitud: p.longitud,
              garage: null,
              hoa: null,
              comunidad_cerrada: null,
              propiedad_nueva: null,
              fotos: p.fotos?.length ? p.fotos : p.foto ? [p.foto] : [],
              tour_virtual_url: null,
              video_url: null,
              descripcion_original: p.descripcion_original,
              copy_venta: p.copy_venta,
              link_referencia: p.link_referencia,
              id_externo: p.id_externo,
              fecha_publicacion: null,
            });
            if (p.falloTexto) ocultas++;
            else subidas++;
            // El agente se guarda en la misma vuelta. Si esto falla la propiedad
            // ya quedó publicada, y "Traer quién la tiene" la recoge después.
            let agente = 'agente pendiente';
            if (p.contacto) {
              try {
                await guardarContacto.mutateAsync({
                  propiedadId: id,
                  campos: {
                    oficina: p.contacto.oficina,
                    agente: p.contacto.agente,
                    agente_telefono: p.contacto.telefono,
                    agente_correo: p.contacto.correo,
                    traido_at: new Date().toISOString(),
                    traido_error: null,
                  },
                });
                agente = [p.contacto.agente, p.contacto.oficina].filter(Boolean).join(' · ') || agente;
              } catch (ex) {
                console.error('contacto:', p.id_externo, ex);
              }
            }
            marcar(base.id_externo, p.falloTexto
              ? { estado: 'error', titulo: p.titulo, detalle: p.falloTexto }
              : { estado: 'lista', titulo: p.titulo, detalle: `${p.fotos?.length ?? 0} fotos · ${agente}` });
          } catch (ex) {
            console.error(`No se pudo subir "${base.titulo}":`, ex);
            marcar(base.id_externo, { estado: 'error', detalle: (ex as Error).message || 'No se pudo subir' });
          }
          hechas++;
          setTrayendoSeleccion(`${hechas} de ${nuevas.length}`);
        }
      }
      // De a dos: más rápido que una por una, sin que RE/MAX empiece a cortar.
      await Promise.all([trabajar(), trabajar()]);

      const fallidas = nuevas.length - subidas - ocultas;
      if (!fallidas) setLinkSeleccion('');
      setResumen(
        `Listo: ${subidas} subida${subidas === 1 ? '' : 's'}.` +
          (saltadas ? ` ${saltadas} ya estaba${saltadas === 1 ? '' : 'n'} en la web.` : '') +
          (ocultas ? ` ${ocultas} guardada${ocultas === 1 ? '' : 's'} sin publicar: falta la descripción.` : '') +
          (fallidas ? ` ${fallidas} no se pudo subir: apretá "Subir selección" otra vez y sube solo las que faltan.` : ''),
      );
    } catch (ex) {
      setResumen((ex as Error).message || 'No se pudo subir la selección.');
    } finally {
      setTrayendoSeleccion(null);
    }
  }

  const terminadas = filas.filter((f) => f.estado === 'lista' || f.estado === 'error').length;
  const porcentaje = filas.length ? Math.round((terminadas / filas.length) * 100) : 0;

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <Card className="border-2 border-dashed border-gold/50 p-4">
        <h3 className="mb-1 flex items-center gap-2 font-serif font-bold text-navy">
          <i className="fas fa-link" /> Extraer propiedad desde un link
        </h3>
        <p className="mb-3 text-xs text-slate-500">
          Pegá el link del listado (share.remax-ccamls.com o remax-centralamerica.com) — lo traemos y extraemos los
          datos con IA para que los revises antes de guardar.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={linkUno}
            onChange={(e) => setLinkUno(e.target.value)}
            placeholder="https://share.remax-ccamls.com/show/..."
            className={inputClass}
          />
          <Button variant="gold" onClick={traerDesdeLink} disabled={trayendoUno} className="shrink-0">
            {trayendoUno ? 'Trayendo...' : (
              <>
                <i className="fas fa-link" /> Traer datos
              </>
            )}
          </Button>
        </div>
      </Card>

      <Card className="border-2 border-dashed border-gold/50 p-4">
        <h3 className="mb-1 flex items-center gap-2 font-serif font-bold text-navy">
          <i className="fas fa-box-archive" /> Subir una selección completa
        </h3>
        <p className="mb-3 text-xs text-slate-500">
          Pegá el link de una selección de RE/MAX Connect (share.remax-ccamls.com/s/...) — trae y sube todas las
          propiedades de esa selección de una sola vez, sin revisión previa.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={linkSeleccion}
            onChange={(e) => setLinkSeleccion(e.target.value)}
            placeholder="https://share.remax-ccamls.com/s/..."
            className={inputClass}
          />
          <Button variant="gold" onClick={subirSeleccionCompleta} disabled={!!trayendoSeleccion} className="shrink-0">
            {trayendoSeleccion || (
              <>
                <i className="fas fa-box-archive" /> Subir selección
              </>
            )}
          </Button>
        </div>

        {(!!trayendoSeleccion || !!filas.length || !!resumen) && (
          <div className="mt-3 space-y-2" aria-live="polite">
            <div
              className="h-2.5 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-label="Avance de la subida"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={porcentaje}
            >
              <div
                className={`h-full rounded-full bg-gold transition-all duration-500 ${trayendoSeleccion && !terminadas ? 'animate-pulse' : ''}`}
                style={{ width: `${trayendoSeleccion ? Math.max(porcentaje, 5) : porcentaje}%` }}
              />
            </div>
            <p className="text-sm font-medium text-slate-700">
              {resumen ?? (filas.length ? `${terminadas} de ${filas.length} propiedades` : 'Leyendo la selección...')}
            </p>
            {!!filas.length && (
              <ul className="max-h-72 space-y-1.5 overflow-y-auto rounded-lg bg-slate-50 p-2 text-xs">
                {filas.map((f) => (
                  <li key={f.id} className="flex gap-2">
                    <i className={`${ICONO[f.estado]} mt-0.5 h-4 w-4 shrink-0 text-center leading-4`} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-slate-700">{f.titulo}</span>
                      <span className="block text-slate-500">{f.detalle}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
