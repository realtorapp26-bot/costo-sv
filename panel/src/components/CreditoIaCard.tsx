import { useState } from 'react';
import { useAnotarRecargaIa, useCreditoIa, useDetalleIa } from '../lib/queries';
import { Button, Card, cx, Field, inputClass, Modal } from './ui';

const RECARGAR = 'https://platform.claude.com/settings/billing';
const PARA: Record<string, string> = {
  traducciones: 'Traducir la web',
  descripciones: 'Escribir descripciones',
  importar: 'Importar propiedades',
  resumen: 'Resumen diario',
};

const usd = (n: number) =>
  n > 0 && n < 0.01
    ? 'menos de $0.01'
    : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const MINIMO = 2;

const hora = (iso: string) =>
  new Date(iso).toLocaleString('es-SV', {
    timeZone: 'America/El_Salvador',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

// Arriba de todo en el Dashboard: solo aparece cuando hay que hacer algo.
export function AvisoCreditoIa() {
  const { data: c, isError } = useCreditoIa();
  if (isError || !c || c.saldo >= MINIMO) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
      <i className="fas fa-triangle-exclamation" aria-hidden="true" />
      <p className="flex-1 text-sm font-semibold">
        {c.saldo <= 0
          ? 'Se acabó el crédito de la IA. La web no puede traducir ni escribir textos nuevos.'
          : `Quedan ${usd(c.saldo)} de crédito de la IA. Recargá para que la web siga traduciendo y escribiendo.`}
      </p>
      <a href={RECARGAR} target="_blank" rel="noopener" className="rounded-lg bg-red-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-red-800">
        Recargar
      </a>
    </div>
  );
}

export function CreditoIaCard() {
  const { data: c, isLoading, isError, error, isFetching, refetch } = useCreditoIa();
  const { data: detalle } = useDetalleIa();
  const anotar = useAnotarRecargaIa();
  const [abierto, setAbierto] = useState(false);
  const [monto, setMonto] = useState('');

  const n = Number(monto.replace(',', '.'));
  const valido = monto.trim() !== '' && Number.isFinite(n) && n > 0 && n <= 10000;

  const agotado = !!c && (c.saldo <= 0 || !!detalle?.sin_credito);
  const bajo = !!c && !agotado && c.saldo < MINIMO;
  const parte = c && c.cargado > 0 ? Math.min(1, Math.max(0, c.saldo / c.cargado)) : 0;

  return (
    <section>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Crédito de la IA</h2>
      <Card className="p-5">
        {isLoading ? (
          <p className="text-sm text-slate-500">Consultando el gasto en Claude…</p>
        ) : isError || !c ? (
          <div role="alert">
            <p className="font-semibold text-red-700">No se pudo consultar el saldo.</p>
            <p className="mt-1 text-sm text-slate-600">
              {error?.message ?? 'El servidor no respondió'}. No se muestra el número anterior porque puede estar viejo.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
                {isFetching ? 'Consultando…' : 'Probar de nuevo'}
              </Button>
              <a href={RECARGAR} target="_blank" rel="noopener" className="px-3.5 py-2 text-sm font-semibold text-navy underline">
                Ver el saldo en Claude
              </a>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className={cx('text-4xl font-bold tabular-nums', agotado || bajo ? 'text-red-700' : 'text-navy')}>
                {usd(Math.max(0, c.saldo))}
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {agotado
                  ? 'Claude está rechazando los pedidos por falta de crédito. Recargá para que la web vuelva a traducir y escribir.'
                  : `Has usado ${usd(c.gastado)} de ${usd(c.cargado)}, según lo que cobró Claude.`}
              </p>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <div
                  className={cx('h-full rounded-full', agotado || bajo ? 'bg-red-600' : 'bg-emerald-600')}
                  style={{ width: `${parte * 100}%` }}
                />
              </div>
              {bajo && <p className="mt-2 text-sm font-semibold text-red-700">Quedan menos de $2. Conviene recargar.</p>}
              <p className="mt-2 text-xs text-slate-500">
                Actualizado: {hora(c.actualizado)}{' '}
                <button type="button" className="font-semibold text-navy underline" onClick={() => refetch()} disabled={isFetching}>
                  {isFetching ? 'Consultando…' : 'Actualizar'}
                </button>
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={RECARGAR}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-2 rounded-lg bg-gold px-3.5 py-2 text-sm font-semibold text-navy shadow-sm hover:bg-gold-light"
                >
                  <i className="fas fa-credit-card" /> Recargar
                </a>
                <Button
                  variant="outline"
                  onClick={() => {
                    anotar.reset();
                    setMonto('');
                    setAbierto(true);
                  }}
                >
                  Anotar recarga
                </Button>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Gastado hoy</span>
                <strong className="tabular-nums text-navy">{usd(c.gastado_hoy)}</strong>
              </div>
              <div className="mt-2 flex justify-between text-sm">
                <span className="text-slate-600">Gastado este mes</span>
                <strong className="tabular-nums text-navy">{usd(c.gastado_mes)}</strong>
              </div>
              {!!detalle?.por_uso.length && (
                <div className="mt-3 border-t border-slate-200 pt-3 text-sm text-slate-600">
                  <p className="text-xs text-slate-500">En qué se fue este mes (cálculo aproximado de la web)</p>
                  <ul className="mt-2 space-y-1.5">
                    {detalle.por_uso.map((u) => (
                      <li key={u.para} className="flex justify-between">
                        <span>{PARA[u.para] ?? 'Antes del contador'}</span>
                        <span className="tabular-nums">{usd(u.costo)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      <Modal open={abierto} onClose={() => setAbierto(false)} title="Anotar recarga">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valido) anotar.mutate(n, { onSuccess: () => setAbierto(false) });
          }}
        >
          <p className="text-sm text-slate-600">
            Escribí cuánto pagaste. Esto solo lo anota en el contador: no cobra nada. Las recargas de $5 (25 de julio) y $10 (31 de
            diciembre) ya están sumadas.
          </p>
          <Field label="Recarga en dólares">
            <input
              className={inputClass}
              inputMode="decimal"
              autoFocus
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              placeholder="20"
            />
          </Field>
          {anotar.isError && <p className="text-sm text-red-700">No se guardó. Probá de nuevo.</p>}
          <Button type="submit" disabled={!valido || anotar.isPending}>
            {anotar.isPending ? 'Guardando…' : 'Guardar'}
          </Button>
        </form>
      </Modal>
    </section>
  );
}
