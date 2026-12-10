// ============================================================
//  Traer de RE/MAX quién tiene cada propiedad
//
//  La página de cada listado trae el agente que lo publicó: nombre,
//  oficina, celular y correo. Esto lo hace para todas las propiedades que
//  todavía no lo tengan guardado, de una.
//
//  EL BUCLE VIVE ACÁ, EN EL NAVEGADOR, igual que el de CompletarFichas: una
//  función de Vercel se muere a los 60 segundos y son ~90 propiedades. Un
//  pedido por propiedad no tiene límite de tiempo total, se ve el avance, y
//  si se cierra la pestaña no se pierde nada: lo que ya se trajo quedó
//  guardado en `propiedades_contacto`.
//
//  Va con una pausa entre pedidos a propósito. Sin pausa, pidiendo las 96
//  de corrido, RE/MAX empieza a responder 403 a la mitad (comprobado el
//  2026-12-09: 88 de 96 pasaron y las 8 últimas se cortaron).
// ============================================================

import { useMemo, useRef, useState } from 'react';
import type { Propiedad, PropiedadContacto } from '../lib/types';
import { traerContactoRemax } from '../lib/importar';
import { useGuardarContacto } from '../lib/queries';
import { Button, Card } from '../components/ui';

const PAUSA_MS = 900;

type Linea = { ok: boolean; titulo: string; detalle: string };

export function TraerContactos({
  propiedades,
  contactos,
  faltaTabla,
}: {
  propiedades: Propiedad[];
  contactos?: Map<string, PropiedadContacto>;
  faltaTabla?: boolean;
}) {
  const guardar = useGuardarContacto();
  const [corriendo, setCorriendo] = useState(false);
  const [estado, setEstado] = useState<string | null>(null);
  const [lineas, setLineas] = useState<Linea[]>([]);
  // Una ref y no estado: el bucle la lee en cada vuelta y necesita ver el
  // valor nuevo apenas se aprieta Pausar, no el de este render.
  const seguir = useRef(false);

  // Las que falta traer: tienen link de RE/MAX y todavía no se intentó, o
  // se intentó y fue un problema pasajero. Las que dieron "el listado ya no
  // existe" NO vuelven a la cola: ahí no hay nada que traer.
  const pendientes = useMemo(
    () =>
      propiedades.filter((p) => {
        if (!p.link_referencia) return false;
        const c = contactos?.get(p.id);
        if (!c) return true;
        if (c.agente || c.oficina) return false;
        return !c.traido_error;
      }),
    [propiedades, contactos],
  );

  async function alternar() {
    if (corriendo) {
      seguir.current = false;
      setCorriendo(false);
      setEstado('Pausado. Lo que ya se trajo quedó guardado.');
      return;
    }
    seguir.current = true;
    setCorriendo(true);
    setLineas([]);
    let listas = 0;
    let dadasDeBaja = 0;
    let conProblema = 0;

    for (const p of pendientes) {
      if (!seguir.current) break;
      setEstado(`Trayendo… ${listas + dadasDeBaja + conProblema} de ${pendientes.length}`);
      let r;
      try {
        r = await traerContactoRemax(p.link_referencia as string);
      } catch (e) {
        setLineas((l) => [{ ok: false, titulo: p.titulo, detalle: 'se cortó: ' + (e as Error).message }, ...l]);
        conProblema += 1;
        // Tres cortes seguidos sin ninguna bien casi siempre es la sesión
        // vencida o la función caída: seguir 90 veces no ayuda a nadie.
        if (conProblema >= 3 && listas === 0) break;
        continue;
      }

      try {
        if ('error' in r) {
          await guardar.mutateAsync({
            propiedadId: p.id,
            campos: { traido_error: r.error, traido_at: new Date().toISOString() },
          });
          if (r.vencido) dadasDeBaja += 1;
          else conProblema += 1;
          setLineas((l) => [{ ok: false, titulo: p.titulo, detalle: r.error }, ...l]);
        } else {
          await guardar.mutateAsync({
            propiedadId: p.id,
            campos: {
              oficina: r.contacto.oficina,
              agente: r.contacto.agente,
              agente_telefono: r.contacto.telefono,
              agente_correo: r.contacto.correo,
              traido_at: new Date().toISOString(),
              traido_error: null,
            },
          });
          listas += 1;
          setLineas((l) => [
            {
              ok: true,
              titulo: p.titulo,
              detalle: `${r.contacto.agente || 'sin nombre'} · ${r.contacto.oficina || 'sin oficina'} · ${r.contacto.telefono || 'sin teléfono'}`,
            },
            ...l,
          ]);
        }
      } catch (e) {
        conProblema += 1;
        setLineas((l) => [{ ok: false, titulo: p.titulo, detalle: 'no se pudo guardar: ' + (e as Error).message }, ...l]);
      }

      await new Promise((s) => setTimeout(s, PAUSA_MS));
    }

    seguir.current = false;
    setCorriendo(false);
    setEstado(
      `${listas} con agente`
      + (dadasDeBaja ? `, ${dadasDeBaja} con el listado dado de baja en RE/MAX` : '')
      + (conProblema ? `, ${conProblema} con problema` : '')
      + '.',
    );
  }

  // Sin la tabla no hay donde guardar: el boton apretaria 90 veces y
  // fallaria 90 veces. Mejor decir que falta y como se arregla.
  if (faltaTabla) {
    return (
      <Card className="space-y-2 border-2 border-dashed border-amber-400 bg-amber-50 p-4">
        <h3 className="font-semibold text-amber-900">
          <i className="fas fa-triangle-exclamation mr-1.5" /> Falta un paso en Supabase
        </h3>
        <p className="text-sm text-amber-900">
          Para guardar a que agente llamar por cada propiedad hace falta crear la tabla
          <code className="mx-1 rounded bg-amber-100 px-1">propiedades_contacto</code>
          en la base. Corre el SQL que te paso Claude en el <strong>SQL Editor</strong> de
          Supabase y volve a cargar esta pagina con <strong>Ctrl+Shift+R</strong>.
        </p>
        <p className="text-xs text-amber-800">
          Mientras tanto el panel funciona igual, solo que la columna &ldquo;Quien la tiene&rdquo;
          queda vacia.
        </p>
      </Card>
    );
  }

  if (!pendientes.length && !lineas.length) return null;

  return (
    <Card className="space-y-3 border-2 border-dashed border-navy/30 p-4">
      <div>
        <h3 className="font-semibold text-navy">
          <i className="fas fa-address-book mr-1.5" /> Traer quién tiene cada propiedad
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          {pendientes.length
            ? `Faltan ${pendientes.length} propiedades por saber a qué agente de RE/MAX llamar.`
            : 'No queda ninguna por traer.'}
        </p>
        {estado && <p className="mt-1 text-sm font-medium text-slate-700">{estado}</p>}
      </div>

      {!!pendientes.length && (
        <Button variant={corriendo ? 'outline' : 'primary'} onClick={alternar}>
          <i className={corriendo ? 'fas fa-pause' : 'fas fa-play'} />
          {corriendo ? ' Pausar' : ' Traerlos'}
        </Button>
      )}

      {!!lineas.length && (
        <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg bg-slate-50 p-2 text-xs">
          {lineas.map((l, i) => (
            <div key={i} className="flex gap-2">
              <span className={l.ok ? 'text-emerald-600' : 'text-amber-600'}>{l.ok ? '✓' : '⚠'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-700">{l.titulo}</span>
                <span className="block text-slate-500">{l.detalle}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
