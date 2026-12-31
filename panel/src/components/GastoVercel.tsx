import { Link } from 'react-router-dom';
import { useGastoVercel } from '../lib/queries';
import type { GastoVercel } from '../lib/types';
import { Button, Card, cx } from './ui';

const USO = 'https://vercel.com/guerrero1/~/usage';
const usd = (n: number) =>
  n > 0 && n < 0.01 ? 'menos de $0.01' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const fecha = (iso: string, conHora = false) =>
  new Date(iso).toLocaleString('es-SV', {
    timeZone: 'America/El_Salvador',
    day: 'numeric',
    month: 'short',
    ...(conHora ? { hour: 'numeric', minute: '2-digit' } : {}),
  });

const SERVICIO: Record<string, string> = {
  'Build CPU Minutes': 'Publicar cambios en las webs',
  'Image Optimization Transformation': 'Ajustar fotos',
  'Image Optimization Cache Writes': 'Guardar fotos ajustadas',
  'Image Optimization Cache Reads': 'Mostrar fotos ajustadas',
  'Fast Origin Transfer': 'Datos entre la web y sus funciones',
  'Fast Data Transfer': 'Datos enviados a visitantes',
  'Deployment Storage': 'Guardar versiones publicadas',
  'Observability Events': 'Registros de actividad',
  'Fluid Provisioned Memory': 'Memoria de las funciones',
  'Fluid Active CPU': 'Procesador de las funciones',
};

// Qué tan cerca está de pagar de más.
function nivel(g: GastoVercel): 'bien' | 'atento' | 'extra' {
  if (g.extra > 0) return 'extra';
  if (g.credito_usado >= g.credito_total * 0.75 || (g.uso_proyectado ?? 0) > g.credito_total) return 'atento';
  return 'bien';
}

export function AvisoGastoVercel() {
  const { data: g, isError } = useGastoVercel();
  if (isError || !g || nivel(g) === 'bien') return null;
  const extra = nivel(g) === 'extra';
  return (
    <div
      role="alert"
      className={cx(
        'flex flex-wrap items-center gap-3 rounded-xl border p-4',
        extra ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-900',
      )}
    >
      <i className="fas fa-triangle-exclamation" aria-hidden="true" />
      <p className="flex-1 text-sm font-semibold">
        {extra
          ? `Vercel ya está cobrando extra: ${usd(g.extra)} además del plan de ${usd(g.plan)}.`
          : `Vercel: llevás ${usd(g.credito_usado)} de los ${usd(g.credito_total)} de uso incluidos en tu plan.`}
      </p>
      <Link to="/gastos" className="text-sm font-semibold underline">
        Ver gastos
      </Link>
    </div>
  );
}

function Desglose({ titulo, filas, total }: { titulo: string; filas: { nombre: string; costo: number }[]; total: number }) {
  return (
    <Card className="p-5">
      <h3 className="text-sm font-bold text-navy">{titulo}</h3>
      {filas.length === 0 && <p className="mt-3 text-sm text-slate-500">Casi sin uso todavía.</p>}
      <ul className="mt-3 space-y-3">
        {filas.slice(0, 6).map((f) => (
          <li key={f.nombre} className="text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-slate-600">{SERVICIO[f.nombre] ?? f.nombre}</span>
              <span className="font-semibold tabular-nums text-navy">{usd(f.costo)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              <div className="h-full rounded-full bg-navy" style={{ width: `${total > 0 ? (f.costo / total) * 100 : 0}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ConsolaVercel() {
  const { data: g, isLoading, isError, error, isFetching, refetch } = useGastoVercel();
  const actualizar = (
    <button type="button" className="font-semibold text-navy underline" onClick={() => refetch()} disabled={isFetching}>
      {isFetching ? 'Consultando…' : 'Actualizar'}
    </button>
  );
  const uso = g ? g.credito_usado + g.extra : 0;
  const n = g ? nivel(g) : 'bien';

  return (
    <section>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Vercel (donde viven tus webs)</h2>
      {isLoading ? (
        <Card className="p-5"><p className="text-sm text-slate-500">Consultando el gasto en Vercel…</p></Card>
      ) : isError || !g ? (
        <Card className="p-5">
          <div role="alert">
            <p className="font-semibold text-red-700">No se pudo consultar el gasto de Vercel.</p>
            <p className="mt-1 text-sm text-slate-600">{error?.message ?? 'El servidor no respondió'}.</p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
                {isFetching ? 'Consultando…' : 'Probar de nuevo'}
              </Button>
              <a href={USO} target="_blank" rel="noopener" className="text-sm font-semibold text-navy underline">Ver en Vercel</a>
            </div>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <p className="text-sm text-slate-600">Próxima factura, el {fecha(g.fin)}</p>
                <div className={cx('mt-1 text-4xl font-bold tabular-nums', n === 'extra' ? 'text-red-700' : 'text-navy')}>
                  {usd(g.factura_proyectada ?? g.factura)}
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {n === 'extra'
                    ? `Plan de ${usd(g.plan)} más el uso extra. Hasta hoy van ${usd(g.extra)} extra.`
                    : n === 'atento'
                      ? 'Vas camino a usar todo lo incluido. Lo que pase de ahí se cobra aparte.'
                      : 'Solo la cuota del plan. A este ritmo no vas a pagar extra.'}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Actualizado: {fecha(g.actualizado, true)} {actualizar}
                </p>
              </div>
              <div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Uso incluido en el plan</span>
                  <strong className="tabular-nums text-navy">{usd(g.credito_usado)} de {usd(g.credito_total)}</strong>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <div
                    className={cx('h-full rounded-full', n === 'extra' ? 'bg-red-600' : n === 'atento' ? 'bg-amber-500' : 'bg-emerald-600')}
                    style={{ width: `${Math.min(100, (g.credito_usado / g.credito_total) * 100)}%` }}
                  />
                </div>
                {g.uso_proyectado !== null && (
                  <div className="mt-3 flex justify-between text-sm">
                    <span className="text-slate-600">Uso esperado al cierre</span>
                    <strong className="tabular-nums text-navy">{usd(g.uso_proyectado)}</strong>
                  </div>
                )}
                <p className="mt-3 text-xs text-slate-500">
                  Ciclo del {fecha(g.inicio)} al {fecha(g.fin)}. Vercel informa por día cerrado, así que lo de hoy aparece mañana.
                </p>
                <a href={USO} target="_blank" rel="noopener" className="mt-3 inline-block text-sm font-semibold text-navy underline">
                  Abrir el detalle en Vercel
                </a>
              </div>
            </div>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Desglose titulo="Uso por página web" filas={g.proyectos} total={uso} />
            <Desglose titulo="En qué se va" filas={g.servicios} total={uso} />
          </div>
        </div>
      )}
    </section>
  );
}
