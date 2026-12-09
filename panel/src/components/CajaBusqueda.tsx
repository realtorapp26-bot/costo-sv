// ============================================================
//  La caja de buscar que tiene cada sección, y el enganche con el buscador
//  de arriba.
//
//  Cuando el buscador global manda a una sección, va con `?q=<lo buscado>` en
//  la dirección. Este hook lo lee y arranca con ese texto ya puesto, para que
//  la página se abra mostrando solo lo que coincide en vez de la lista
//  completa — si no, el clic lleva a la sección correcta pero deja a Walter
//  buscando a ojo otra vez.
// ============================================================

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { inputClass } from './ui';

export function useTextoBusqueda(): [string, (v: string) => void] {
  const [params, setParams] = useSearchParams();
  const [texto, setTexto] = useState(params.get('q') || '');

  // Si el buscador de arriba manda a esta misma sección otra vez, con otro
  // texto, la caja tiene que seguirlo.
  const q = params.get('q') || '';
  useEffect(() => { setTexto(q); }, [q]);

  function cambiar(v: string) {
    setTexto(v);
    // La dirección se mantiene al día para que la búsqueda se pueda compartir
    // o recargar. `replace` para no llenar el botón "atrás" con cada letra.
    const p = new URLSearchParams(params);
    if (v) p.set('q', v); else p.delete('q');
    setParams(p, { replace: true });
  }

  return [texto, cambiar];
}

export function CajaBusqueda({
  valor, onChange, placeholder,
}: { valor: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <i className="fas fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
      <input
        type="search"
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${inputClass} pl-8`}
      />
    </div>
  );
}
