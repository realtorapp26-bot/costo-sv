// ============================================================
//  La caja de buscar de la barra de arriba.
//
//  Antes era un <input disabled> con el title "El buscador global llega en la
//  proxima version": se veia igual que un buscador de verdad y no hacia nada.
//
//  Busca en propiedades, leads, KYC, contratos y cartas a la vez, agrupa por
//  seccion y al hacer clic lleva a esa pagina con el texto ya aplicado
//  (`?q=`), para que no haya que volver a escribirlo.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCartas, useContratos, useKyc, useLeads, usePropiedades } from '../lib/queries';
import { buscarEnTodo, type Resultado, type Seccion } from '../lib/buscar';

export function BuscadorGlobal() {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  // Las cinco listas ya están en memoria si la sección se visitó; si no,
  // TanStack las trae una vez y las deja cacheadas.
  const { data: propiedades } = usePropiedades();
  const { data: leads } = useLeads();
  const { data: kyc } = useKyc();
  const { data: contratos } = useContratos();
  const { data: cartas } = useCartas();

  const resultados = useMemo(
    () => buscarEnTodo(texto, { propiedades, leads, kyc, contratos, cartas }),
    [texto, propiedades, leads, kyc, contratos, cartas],
  );

  // Al cambiar la búsqueda, el marcado vuelve al primero: si no, Enter podría
  // abrir un resultado que ya no está en la lista.
  useEffect(() => { setMarcado(0); }, [texto]);

  // Al cambiar de seccion, la caja muestra lo que esa pagina esta filtrando.
  const qActual = params.get('q') || '';
  useEffect(() => { setTexto(qActual); }, [qActual]);

  // Cerrar al hacer clic afuera.
  useEffect(() => {
    function fuera(e: MouseEvent) {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    }
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);

  // Cada letra filtra tambien la pagina que esta abierta detras, no solo el
  // desplegable: pedido de Walter, y es lo que uno espera de un buscador.
  // Va por el `?q=` de la direccion, que es de donde cada seccion lee su
  // filtro, asi que no hace falta cablear nada pagina por pagina.
  function escribir(valor: string) {
    setTexto(valor);
    setAbierto(true);
    const p = new URLSearchParams(params);
    if (valor.trim()) p.set('q', valor); else p.delete('q');
    // `replace` para no llenar el boton "atras" con una entrada por letra.
    setParams(p, { replace: true });
  }

  function ir(r: Resultado) {
    setAbierto(false);
    // El texto se deja puesto a proposito: la pagina a la que se llega queda
    // filtrada por el mismo texto, y vaciar la caja haria que no se entienda
    // por que la lista esta recortada.
    navigate(r.ruta);
  }

  function teclas(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { setAbierto(false); return; }
    if (!resultados.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setMarcado((i) => (i + 1) % resultados.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((i) => (i - 1 + resultados.length) % resultados.length); }
    if (e.key === 'Enter') { e.preventDefault(); ir(resultados[marcado] || resultados[0]); }
  }

  const porSeccion = useMemo(() => {
    const m = new Map<Seccion, Resultado[]>();
    for (const r of resultados) {
      if (!m.has(r.seccion)) m.set(r.seccion, []);
      m.get(r.seccion)!.push(r);
    }
    return [...m.entries()];
  }, [resultados]);

  const hayTexto = texto.trim().length >= 2;

  return (
    <div ref={caja} className="relative hidden max-w-sm flex-1 sm:block">
      <i className="fas fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
      <input
        type="search"
        value={texto}
        onChange={(e) => escribir(e.target.value)}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclas}
        placeholder="Buscar cliente, propiedad…"
        className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-sm outline-none focus:border-navy focus:bg-white"
      />

      {abierto && hayTexto && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {!resultados.length && (
            <div className="px-3 py-3 text-xs text-slate-500">
              No se encontró nada con “{texto.trim()}”.
            </div>
          )}
          {porSeccion.map(([seccion, filas]) => (
            <div key={seccion}>
              <div className="px-3 pb-1 pt-2 text-[0.65rem] font-semibold uppercase tracking-wide text-slate-400">
                {seccion}
              </div>
              {filas.map((r) => {
                const i = resultados.indexOf(r);
                return (
                  <button
                    key={`${seccion}-${i}`}
                    type="button"
                    onMouseEnter={() => setMarcado(i)}
                    onClick={() => ir(r)}
                    className={`flex w-full items-start gap-2.5 px-3 py-1.5 text-left ${
                      i === marcado ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <i className={`${r.icono} mt-0.5 w-4 shrink-0 text-center text-xs text-slate-400`} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-slate-700">{r.titulo}</span>
                      {r.detalle && (
                        <span className="block truncate text-[0.7rem] text-slate-400">{r.detalle}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
