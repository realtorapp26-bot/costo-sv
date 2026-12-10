// ============================================================
//  A quién llamar por una propiedad
//
//  El catálogo mezcla captaciones propias de Walter con listados de otras
//  oficinas RE/MAX traídos por Connect. Cuando entra un lead por una de
//  esas, hay que llamar al agente que la tiene para coordinar la visita —
//  y hasta hoy el panel solo guardaba el link del listado.
//
//  Dos piezas:
//   - <QuienLaTiene>: una línea compacta para la lista de propiedades, con
//     el botón de llamar al lado. No abre nada: se marca desde ahí.
//   - <ContactoSeccion>: el bloque del formulario, con el dato de RE/MAX,
//     el botón para volver a traerlo, y los campos del dueño real que
//     escribe Walter.
//
//  Los datos viven en `propiedades_contacto`, no en `propiedades`, porque
//  `propiedades` la lee cualquiera sin sesión — ver lib/types.ts.
// ============================================================

import { useEffect, useMemo, useState } from 'react';
import type { LeadConContacto, Propiedad, PropiedadContacto } from '../lib/types';
import { emparejarPropiedad } from '../lib/emparejarPropiedad';
import { traerContactoRemax } from '../lib/importar';
import { useGuardarContacto } from '../lib/queries';
import { Button, cx, inputClass } from './ui';

// El teléfono se guarda ya en formato internacional (+503...), pero lo que
// Walter pudo haber tipeado a mano no. Los links `tel:` y `wa.me` solo
// funcionan con cifras.
function soloCifras(tel: string | null | undefined): string | null {
  if (!tel) return null;
  const d = String(tel).replace(/\D+/g, '');
  if (d.length < 8) return null;
  return d.length === 8 ? '503' + d : d;
}

function BotonesLlamar({ telefono, correo, nombre }: { telefono: string | null; correo?: string | null; nombre?: string | null }) {
  const cifras = soloCifras(telefono);
  if (!cifras && !correo) return null;
  const saludo = encodeURIComponent(
    `Buen día${nombre ? ' ' + String(nombre).split(' ')[0] : ''}, soy Walter Guerrero de RE/MAX Elite. Le escribo por una de sus propiedades.`,
  );
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {cifras && (
        <a
          href={`tel:+${cifras}`}
          title={`Llamar a ${telefono}`}
          aria-label={`Llamar a ${nombre || telefono}`}
          className="rounded p-1.5 text-navy hover:bg-navy/10"
        >
          <i className="fas fa-phone" />
        </a>
      )}
      {cifras && (
        <a
          href={`https://wa.me/${cifras}?text=${saludo}`}
          target="_blank"
          rel="noopener noreferrer"
          title={`WhatsApp a ${telefono}`}
          aria-label={`WhatsApp a ${nombre || telefono}`}
          className="rounded p-1.5 text-emerald-600 hover:bg-emerald-50"
        >
          <i className="fab fa-whatsapp" />
        </a>
      )}
      {correo && (
        <a
          href={`mailto:${correo}`}
          title={`Correo a ${correo}`}
          aria-label={`Correo a ${nombre || correo}`}
          className="rounded p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <i className="fas fa-envelope" />
        </a>
      )}
    </span>
  );
}

// Una línea para la lista. El dueño que escribió Walter va primero: si lo
// puso, es a quien quiere llamar. Si no, el agente de RE/MAX.
export function QuienLaTiene({ contacto, compacto }: { contacto?: PropiedadContacto; compacto?: boolean }) {
  if (!contacto) {
    return <span className="text-xs text-slate-300">—</span>;
  }
  if (contacto.propietario_nombre || contacto.propietario_telefono) {
    return (
      <span className="flex min-w-0 items-center gap-1">
        <span className="min-w-0">
          <span className="block truncate text-slate-700">{contacto.propietario_nombre || 'Dueño'}</span>
          <span className="block truncate text-[0.7rem] text-slate-400">Dueño (lo escribiste vos)</span>
        </span>
        <BotonesLlamar telefono={contacto.propietario_telefono} nombre={contacto.propietario_nombre} />
      </span>
    );
  }
  if (!contacto.agente && !contacto.oficina) {
    return (
      <span className="text-xs text-slate-400" title={contacto.traido_error || undefined}>
        {contacto.traido_error ? 'No se pudo traer' : '—'}
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-1">
      <span className="min-w-0">
        <span className="block truncate text-slate-700">{contacto.agente || 'Sin agente'}</span>
        {contacto.oficina && (
          <span className={cx('block truncate text-[0.7rem]', /ELITE/i.test(contacto.oficina) ? 'text-gold' : 'text-slate-400')}>
            {contacto.oficina}
          </span>
        )}
      </span>
      {!compacto && (
        <BotonesLlamar telefono={contacto.agente_telefono} correo={contacto.agente_correo} nombre={contacto.agente} />
      )}
    </span>
  );
}

// El bloque del formulario de la propiedad.
export function ContactoSeccion({ propiedad, contacto }: { propiedad: Propiedad; contacto?: PropiedadContacto }) {
  const guardar = useGuardarContacto();
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [notas, setNotas] = useState('');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [trayendo, setTrayendo] = useState(false);

  // Al abrir otra propiedad los campos tienen que mostrar los de ESA, no los
  // de la anterior que quedaron en el estado.
  useEffect(() => {
    setNombre(contacto?.propietario_nombre ?? '');
    setTelefono(contacto?.propietario_telefono ?? '');
    setNotas(contacto?.notas ?? '');
    setMensaje(null);
  }, [propiedad.id, contacto?.updated_at]);

  async function traerDeRemax() {
    if (!propiedad.link_referencia) return;
    setTrayendo(true);
    setMensaje(null);
    try {
      const r = await traerContactoRemax(propiedad.link_referencia);
      if ('error' in r) {
        // El motivo se guarda, no solo se muestra: así la próxima vez el
        // panel sabe que acá no hay nada que traer y por qué.
        await guardar.mutateAsync({
          propiedadId: propiedad.id,
          campos: { traido_error: r.error, traido_at: new Date().toISOString() },
        });
        setMensaje(r.error);
        return;
      }
      await guardar.mutateAsync({
        propiedadId: propiedad.id,
        campos: {
          oficina: r.contacto.oficina,
          agente: r.contacto.agente,
          agente_telefono: r.contacto.telefono,
          agente_correo: r.contacto.correo,
          traido_at: new Date().toISOString(),
          traido_error: null,
        },
      });
      setMensaje(`Listo: ${r.contacto.agente || 'sin nombre'} — ${r.contacto.oficina || 'sin oficina'}`);
    } catch (e) {
      setMensaje('No se pudo guardar: ' + (e as Error).message);
    } finally {
      setTrayendo(false);
    }
  }

  async function guardarDueno() {
    setMensaje(null);
    try {
      await guardar.mutateAsync({
        propiedadId: propiedad.id,
        campos: {
          propietario_nombre: nombre.trim() || null,
          propietario_telefono: telefono.trim() || null,
          notas: notas.trim() || null,
        },
      });
      setMensaje('Guardado.');
    } catch (e) {
      setMensaje('No se pudo guardar: ' + (e as Error).message);
    }
  }

  const hayAgente = contacto?.agente || contacto?.oficina;

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Agente que la publicó en RE/MAX
          </span>
          {propiedad.link_referencia && (
            <Button variant="outline" type="button" disabled={trayendo} onClick={traerDeRemax}>
              <i className={cx('fas', trayendo ? 'fa-spinner fa-spin' : 'fa-rotate')} />
              {hayAgente ? ' Volver a traer' : ' Traer de RE/MAX'}
            </Button>
          )}
        </div>
        {hayAgente ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 text-sm">
              <div className="font-medium text-slate-800">{contacto?.agente}</div>
              <div className="text-xs text-slate-500">{contacto?.oficina}</div>
              <div className="text-xs text-slate-500">
                {contacto?.agente_telefono}
                {contacto?.agente_correo ? ` · ${contacto.agente_correo}` : ''}
              </div>
            </div>
            <BotonesLlamar
              telefono={contacto?.agente_telefono ?? null}
              correo={contacto?.agente_correo}
              nombre={contacto?.agente}
            />
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            {contacto?.traido_error
              ? contacto.traido_error
              : propiedad.link_referencia
                ? 'Todavía no se trajo. Apretá “Traer de RE/MAX”.'
                : 'Esta propiedad no tiene link de RE/MAX, así que no hay de dónde traerlo.'}
          </p>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 p-3">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Dueño de la propiedad
        </span>
        <p className="mb-2 text-xs text-slate-500">
          RE/MAX no publica al dueño, así que esto lo escribís vos. Si la captaste vos, el nombre
          ya está en el contrato de comercialización.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre del dueño"
            className={inputClass}
          />
          <input
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="Teléfono (7000-0000)"
            className={inputClass}
          />
        </div>
        <textarea
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          rows={2}
          placeholder="Notas: horarios para visitar, quién tiene la llave…"
          className={inputClass + ' mt-2'}
        />
        <div className="mt-2 flex items-center gap-2">
          <Button variant="outline" type="button" disabled={guardar.isPending} onClick={guardarDueno}>
            <i className="fas fa-floppy-disk" /> Guardar el dueño
          </Button>
          <span className="text-[0.7rem] text-slate-400">Se guarda aparte del resto del formulario.</span>
        </div>
      </div>

      {mensaje && <p className="text-xs text-slate-600">{mensaje}</p>}
    </div>
  );
}

// La celda de la lista. Si todavia no se trajo el dato, en vez de un guion
// muestra el boton para traerlo de esa sola propiedad.
//
// POR QUE EXISTE: el bloque que las trae todas de una vive arriba de la
// pagina, y Walter trabaja con la tabla a media pantalla -- apretar un
// boton que no ve no es una opcion. El boton tiene que estar donde esta el
// dato que falta.
export function CeldaQuienLaTiene({
  propiedad,
  contacto,
}: {
  propiedad: Propiedad;
  contacto?: PropiedadContacto;
}) {
  const guardar = useGuardarContacto();
  const [trayendo, setTrayendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yaTiene = !!(contacto && (contacto.agente || contacto.oficina
    || contacto.propietario_nombre || contacto.propietario_telefono));

  async function traer() {
    if (!propiedad.link_referencia) return;
    setTrayendo(true);
    setError(null);
    try {
      const r = await traerContactoRemax(propiedad.link_referencia);
      if ('error' in r) {
        await guardar.mutateAsync({
          propiedadId: propiedad.id,
          campos: { traido_error: r.error, traido_at: new Date().toISOString() },
        });
        setError(r.error);
        return;
      }
      await guardar.mutateAsync({
        propiedadId: propiedad.id,
        campos: {
          oficina: r.contacto.oficina,
          agente: r.contacto.agente,
          agente_telefono: r.contacto.telefono,
          agente_correo: r.contacto.correo,
          traido_at: new Date().toISOString(),
          traido_error: null,
        },
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTrayendo(false);
    }
  }

  if (yaTiene) return <QuienLaTiene contacto={contacto} />;

  if (!propiedad.link_referencia) {
    return <span className="text-xs text-slate-300" title="Sin link de RE/MAX">—</span>;
  }

  const motivo = error || contacto?.traido_error;

  return (
    <span className="flex min-w-0 flex-col items-start gap-0.5">
      <button
        type="button"
        onClick={traer}
        disabled={trayendo}
        className="rounded-full border border-navy/30 px-2 py-0.5 text-[0.7rem] font-semibold text-navy hover:bg-navy/10 disabled:opacity-50"
      >
        <i className={cx('fas mr-1', trayendo ? 'fa-spinner fa-spin' : 'fa-download')} />
        {trayendo ? 'Trayendo…' : 'Traer'}
      </button>
      {motivo && <span className="line-clamp-2 text-[0.65rem] text-amber-600">{motivo}</span>}
    </span>
  );
}

// ============================================================
//  A quien llamar por un LEAD
//
//  El lead no apunta a una propiedad: guarda texto libre y la pagina donde
//  convirtio. `emparejarPropiedad` decide cual es, y a proposito devuelve
//  null ante cualquier duda -- ver panel/src/lib/emparejarPropiedad.ts.
//
//  Muestra el TITULO de la propiedad junto al agente, no solo el agente:
//  asi, si el emparejamiento se equivoco, se nota antes de marcar el
//  telefono y no en medio de la llamada.
// ============================================================
export function QuienLaTieneDelLead({
  lead,
  propiedades,
  contactos,
  compacto,
}: {
  lead: Pick<LeadConContacto, 'propiedad_referencia' | 'pagina'>;
  propiedades: Propiedad[];
  contactos?: Map<string, PropiedadContacto>;
  compacto?: boolean;
}) {
  const propiedad = useMemo(
    () => emparejarPropiedad(lead, propiedades),
    [lead.propiedad_referencia, lead.pagina, propiedades],
  );
  if (!propiedad) return <span className="text-xs text-slate-300">—</span>;

  const contacto = contactos?.get(propiedad.id);
  const propia = propiedad.captacion_propia;

  if (!contacto || (!contacto.agente && !contacto.oficina
      && !contacto.propietario_nombre && !contacto.propietario_telefono)) {
    return (
      <span className="block min-w-0 text-xs">
        <span className="block truncate text-slate-500" title={propiedad.titulo}>
          {propiedad.titulo}
        </span>
        <span className="text-slate-300">
          {propia ? 'Es tuya' : 'Sin traer todavía'}
        </span>
      </span>
    );
  }

  return (
    <span className="block min-w-0 text-xs">
      {!compacto && (
        <span className="mb-0.5 block truncate text-[0.7rem] text-slate-400" title={propiedad.titulo}>
          {propiedad.titulo}
        </span>
      )}
      <QuienLaTiene contacto={contacto} />
    </span>
  );
}
