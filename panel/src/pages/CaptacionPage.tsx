import { useState } from 'react';
import type { CaptacionCampos, CaptacionDueno, CaptacionEstado } from '../lib/types';
import { useBorrarCaptacion, useCaptacion, useGuardarCaptacion } from '../lib/queries';
import { Badge, Button, Card, Chip, EmptyState, Field, Modal, StatCard, cx, inputClass } from '../components/ui';

// Encuentra24 prohíbe leer sus anuncios con robots: estos botones solo abren
// la búsqueda (anuncios de la última semana) para que Walter la mire él.
const E24 = 'https://www.encuentra24.com/el-salvador-es/';
const BUSQUEDAS = [
  { label: 'Casas · La Libertad', ruta: 'bienes-raices-venta-de-propiedades-casas/la-libertad' },
  { label: 'Casas · San Salvador', ruta: 'bienes-raices-venta-de-propiedades-casas/san-salvador' },
  { label: 'Casas · La Paz', ruta: 'bienes-raices-venta-de-propiedades-casas/la-paz' },
  { label: 'Casas · San Miguel', ruta: 'bienes-raices-venta-de-propiedades-casas/san-miguel' },
  { label: 'Casas · La Unión', ruta: 'bienes-raices-venta-de-propiedades-casas/la-union' },
  { label: 'Casas · todo el país', ruta: 'bienes-raices-venta-de-propiedades-casas' },
];

const ESTADOS: Record<CaptacionEstado, { label: string; clase: string }> = {
  nuevo: { label: 'Nuevo', clase: 'bg-blue-100 text-blue-700' },
  contactado: { label: 'Contactado', clase: 'bg-amber-100 text-amber-700' },
  visita: { label: 'Con visita', clase: 'bg-violet-100 text-violet-700' },
  captado: { label: 'Captado', clase: 'bg-emerald-100 text-emerald-700' },
  descartado: { label: 'Descartado', clase: 'bg-slate-100 text-slate-500' },
};
const ORDEN = Object.keys(ESTADOS) as CaptacionEstado[];

const VACIO: CaptacionCampos = {
  dueno: null, telefono: null, propiedad: '', zona: null, precio: null,
  link: null, notas: null, estado: 'nuevo', proximo: null, contactado_at: null,
};

const dinero = (n: number | null) => (n == null ? null : '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }));
const linkValido = (l: string | null) => (l && /^https?:\/\//i.test(l) ? l : null);

function telefonoWa(t: string | null) {
  const n = String(t ?? '').replace(/\D/g, '');
  if (!n) return null;
  return n.length === 8 ? '503' + n : n;
}

function mensaje(d: CaptacionDueno) {
  const saludo = d.dueno ? `Hola ${d.dueno.trim().split(' ')[0]}, ¿cómo está?` : 'Hola, ¿cómo está?';
  return (
    `${saludo} Le saluda Walter Guerrero, de RE/MAX Elite. Vi su anuncio: ${d.propiedad}${d.zona ? `, en ${d.zona}` : ''}.` +
    (linkValido(d.link) ? `\n${d.link}` : '') +
    '\n\n¿Todavía la tiene disponible? Trabajo con compradores de aquí y del exterior, y me gustaría conocerla. Si le parece, la vemos esta semana, sin compromiso.'
  );
}

export function CaptacionPage() {
  const { data: duenos = [], isLoading, error } = useCaptacion();
  const guardar = useGuardarCaptacion();
  const borrar = useBorrarCaptacion();
  const [filtro, setFiltro] = useState<CaptacionEstado | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<CaptacionDueno | null>(null);
  const [form, setForm] = useState<CaptacionCampos>(VACIO);
  const [aviso, setAviso] = useState<string | null>(null);

  function abrir(d: CaptacionDueno | null) {
    setEditando(d);
    if (d) {
      const { id: _id, created_at: _c, ...campos } = d;
      setForm(campos);
    } else setForm(VACIO);
    setAviso(null);
    setAbierto(true);
  }
  const set = <K extends keyof CaptacionCampos>(k: K, v: CaptacionCampos[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function cambiar(d: CaptacionDueno, campos: Partial<CaptacionCampos>) {
    try {
      await guardar.mutateAsync({ id: d.id, campos });
    } catch (e) {
      alert((e as Error).message || 'No se pudo guardar.');
    }
  }

  async function enviar() {
    if (!form.propiedad.trim()) return setAviso('Escribí qué propiedad es.');
    if (form.link && !linkValido(form.link)) return setAviso('El link tiene que empezar con https://');
    const tel = telefonoWa(form.telefono);
    const repetido = duenos.find(
      (d) => d.id !== editando?.id && ((form.link && d.link === form.link) || (tel && telefonoWa(d.telefono) === tel)),
    );
    if (repetido && !confirm(`Ya tenés guardado "${repetido.propiedad}" con ese mismo teléfono o link. ¿Guardar igual?`)) return;
    try {
      await guardar.mutateAsync({ id: editando?.id, campos: { ...form, propiedad: form.propiedad.trim() } });
      setAbierto(false);
    } catch (e) {
      setAviso((e as Error).message || 'No se pudo guardar.');
    }
  }

  function escribir(d: CaptacionDueno) {
    const tel = telefonoWa(d.telefono);
    if (!tel) return;
    window.open(`https://wa.me/${tel}?text=${encodeURIComponent(mensaje(d))}`, '_blank', 'noopener');
    if (d.estado === 'nuevo') cambiar(d, { estado: 'contactado', contactado_at: new Date().toISOString() });
  }

  const cuenta = (e: CaptacionEstado) => duenos.filter((d) => d.estado === e).length;
  const visibles = duenos.filter((d) => (filtro ? d.estado === filtro : d.estado !== 'descartado'));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-navy">Captación</h1>
          <p className="text-sm text-slate-500">Dueños que venden por su cuenta. Solo vos ves esta lista.</p>
        </div>
        <Button onClick={() => abrir(null)}>
          <i className="fas fa-plus" /> Guardar dueño
        </Button>
      </div>

      <Card className="p-4">
        <h2 className="mb-1 font-serif font-bold text-navy">Buscar dueños en Encuentra24</h2>
        <p className="mb-3 text-xs text-slate-500">
          Abre los anuncios de la última semana. Los que no tienen el logo de una inmobiliaria suelen ser de dueños.
        </p>
        <div className="flex flex-wrap gap-2">
          {BUSQUEDAS.map((b) => (
            <a
              key={b.ruta}
              href={`${E24}${b.ruta}?q=time.7`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {b.label} <i className="fas fa-arrow-up-right-from-square ml-1 text-xs text-slate-400" />
            </a>
          ))}
        </div>
      </Card>

      {error ? (
        <EmptyState>
          Falta un paso para activar esta sección: crear la tabla en Supabase. Pedile a Claude el texto para pegar.
        </EmptyState>
      ) : isLoading ? (
        <EmptyState>Cargando…</EmptyState>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Por escribir" value={cuenta('nuevo')} icon="fas fa-user-plus" tono="blue" />
            <StatCard label="Contactados" value={cuenta('contactado')} icon="fas fa-comment" tono="amber" />
            <StatCard label="Con visita" value={cuenta('visita')} icon="fas fa-calendar-check" />
            <StatCard label="Captados" value={cuenta('captado')} icon="fas fa-handshake" tono="emerald" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Chip active={!filtro} onClick={() => setFiltro(null)}>Todos</Chip>
            {ORDEN.map((e) => (
              <Chip key={e} active={filtro === e} onClick={() => setFiltro(e)}>{ESTADOS[e].label}</Chip>
            ))}
          </div>
          {!visibles.length ? (
            <EmptyState>{duenos.length ? 'No hay dueños en este grupo.' : 'Todavía no guardaste ningún dueño.'}</EmptyState>
          ) : (
            <div className="space-y-3">
              {visibles.map((d) => (
                <Card key={d.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-navy">{d.propiedad}</div>
                      <div className="text-xs text-slate-500">
                        {[d.dueno, d.zona, dinero(d.precio), d.telefono].filter(Boolean).join(' · ')}
                      </div>
                      {d.proximo && <div className="mt-1 text-xs text-amber-700">Volver a llamar: {d.proximo.split('-').reverse().join('/')}</div>}
                    </div>
                    <Badge className={ESTADOS[d.estado].clase}>{ESTADOS[d.estado].label}</Badge>
                  </div>
                  {d.notas && <p className="whitespace-pre-line text-sm text-slate-600">{d.notas}</p>}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button onClick={() => escribir(d)} disabled={!telefonoWa(d.telefono)}>
                      <i className="fab fa-whatsapp" /> Escribir
                    </Button>
                    {linkValido(d.link) && (
                      <a
                        href={d.link!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <i className="fas fa-link" /> Ver anuncio
                      </a>
                    )}
                    <select
                      aria-label="Estado"
                      className={cx(inputClass, '!w-auto')}
                      value={d.estado}
                      onChange={(e) => cambiar(d, { estado: e.target.value as CaptacionEstado })}
                    >
                      {ORDEN.map((e) => <option key={e} value={e}>{ESTADOS[e].label}</option>)}
                    </select>
                    <Button variant="outline" onClick={() => abrir(d)}>
                      <i className="fas fa-pen" /> Editar
                    </Button>
                    <Button
                      variant="outline"
                      aria-label="Eliminar"
                      onClick={() => confirm(`¿Eliminar "${d.propiedad}"? No se puede deshacer.`) && borrar.mutate(d.id)}
                    >
                      <i className="fas fa-trash" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={abierto} onClose={() => setAbierto(false)} title={editando ? 'Editar dueño' : 'Guardar dueño'}>
        <div className="space-y-4">
          <Field label="Link del anuncio">
            <input className={inputClass} value={form.link ?? ''} onChange={(e) => set('link', e.target.value.trim() || null)} placeholder="https://..." />
          </Field>
          <Field label="Qué propiedad es">
            <input className={inputClass} value={form.propiedad} onChange={(e) => set('propiedad', e.target.value)} placeholder="Ej: Casa de 3 habitaciones con piscina" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre del dueño">
              <input className={inputClass} value={form.dueno ?? ''} onChange={(e) => set('dueno', e.target.value || null)} />
            </Field>
            <Field label="Teléfono">
              <input className={inputClass} type="tel" value={form.telefono ?? ''} onChange={(e) => set('telefono', e.target.value || null)} />
            </Field>
            <Field label="Zona">
              <input className={inputClass} value={form.zona ?? ''} onChange={(e) => set('zona', e.target.value || null)} />
            </Field>
            <Field label="Precio (US$)">
              <input
                className={inputClass}
                inputMode="numeric"
                value={form.precio ?? ''}
                onChange={(e) => {
                  const n = e.target.value.replace(/[^\d]/g, '');
                  set('precio', n ? Number(n) : null);
                }}
              />
            </Field>
            <Field label="Volver a llamar el">
              <input className={inputClass} type="date" value={form.proximo ?? ''} onChange={(e) => set('proximo', e.target.value || null)} />
            </Field>
          </div>
          <Field label="Notas">
            <textarea className={inputClass} rows={3} value={form.notas ?? ''} onChange={(e) => set('notas', e.target.value || null)} />
          </Field>
          {aviso && <p className="text-sm text-red-600">{aviso}</p>}
          <Button onClick={enviar} disabled={guardar.isPending}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </Modal>
    </div>
  );
}
