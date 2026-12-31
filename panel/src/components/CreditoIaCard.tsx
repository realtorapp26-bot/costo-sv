import { useState } from 'react';
import { useAnotarCreditoIa, useCreditoIa } from '../lib/queries';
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

export function CreditoIaCard() {
  const { data: c, isLoading, error } = useCreditoIa();
  const anotar = useAnotarCreditoIa();
  const [modo, setModo] = useState<'recarga' | 'saldo' | null>(null);
  const [monto, setMonto] = useState('');
  const abrir = (m: 'recarga' | 'saldo') => {
    anotar.reset();
    setMonto(m === 'recarga' ? '20' : '');
    setModo(m);
  };

  const n = Number(monto.replace(',', '.'));
  const valido = monto.trim() !== '' && Number.isFinite(n) && n <= 10000 && (modo === 'saldo' ? n >= 0 : n > 0);

  const saldo = c?.saldo ?? null;
  const agotado = !!c && (c.sin_credito || (saldo !== null && saldo <= 0));
  const bajo = !agotado && saldo !== null && saldo < 5;
  const parte = c && saldo !== null && c.cargado > 0 ? Math.min(1, Math.max(0, saldo / c.cargado)) : 0;

  return (
    <section>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-400">Crédito de la IA</h2>
      <Card className="p-5">
        {isLoading ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : error || !c ? (
          <p className="text-sm text-slate-600">
            No se pudo leer el crédito. Si es la primera vez, falta crear el contador en Supabase.
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <div className={cx('text-4xl font-bold tabular-nums', agotado ? 'text-red-700' : 'text-navy')}>
                {c.sin_credito ? 'Sin crédito' : saldo === null ? 'Sin anotar' : usd(Math.max(0, saldo))}
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {agotado
                  ? 'La web no puede traducir ni escribir textos nuevos hasta que recargués.'
                  : saldo === null
                    ? 'Anotá cuánto recargaste y desde ahí se va descontando solo.'
                    : `Saldo aproximado. Has usado ${usd(c.gastado)} de ${usd(c.cargado)}.`}
              </p>
              {saldo !== null && !c.sin_credito && (
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <div
                    className={cx('h-full rounded-full', agotado || bajo ? 'bg-red-600' : 'bg-emerald-600')}
                    style={{ width: `${parte * 100}%` }}
                  />
                </div>
              )}
              {bajo && <p className="mt-2 text-sm font-semibold text-red-700">Queda poco. Conviene recargar.</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={RECARGAR}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-2 rounded-lg bg-gold px-3.5 py-2 text-sm font-semibold text-navy shadow-sm hover:bg-gold-light"
                >
                  <i className="fas fa-credit-card" /> Recargar
                </a>
                <Button variant="outline" onClick={() => abrir('recarga')}>
                  Anotar recarga
                </Button>
                <Button variant="ghost" onClick={() => abrir('saldo')}>
                  Corregir saldo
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
              {c.por_uso.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-slate-200 pt-3 text-sm text-slate-600">
                  {c.por_uso.map((u) => (
                    <li key={u.para} className="flex justify-between">
                      <span>{PARA[u.para] ?? 'Antes del contador'}</span>
                      <span className="tabular-nums">{usd(u.costo)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Card>

      <Modal
        open={modo !== null}
        onClose={() => setModo(null)}
        title={modo === 'saldo' ? 'Corregir saldo' : 'Anotar recarga'}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (modo && valido) anotar.mutate({ tipo: modo, monto: n }, { onSuccess: () => setModo(null) });
          }}
        >
          <p className="text-sm text-slate-600">
            {modo === 'saldo'
              ? 'Escribí el saldo que ves en la página de Claude, en Billing. El contador sigue desde ahí.'
              : 'Escribí cuánto pagaste. Esto solo lo anota en el contador: no cobra nada.'}
          </p>
          <Field label={modo === 'saldo' ? 'Saldo en dólares' : 'Recarga en dólares'}>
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
