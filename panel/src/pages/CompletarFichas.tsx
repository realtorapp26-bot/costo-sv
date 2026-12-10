// ============================================================
//  Completar las fichas viejas (pendiente 13)
//
//  Las fichas importadas antes de diciembre de 2026 se bajaron con un prompt
//  que pedia "3-5 oraciones": se traia la descripcion completa de RE/MAX y
//  despues se tiraba. Esto vuelve a leer la pagina de cada propiedad y
//  reescribe el texto con secciones, medidas y amenidades.
//
//  EL BUCLE VIVE ACA, EN EL NAVEGADOR, no en el servidor: una funcion de
//  Vercel se muere a los 60 segundos y cada ficha tarda cerca de medio
//  minuto. Haciendo un pedido por ficha no hay limite de tiempo total, se ve
//  el avance, y si se cierra la pestana no se pierde nada -- el servidor
//  anota cuales ya hizo en `propiedades_copy_respaldo`.
//
//  Mismo bloque que el del panel clasico (panel.html), porque una feature de
//  panel va en los dos. El trabajo de verdad lo hace lib/rellenarFichas.js.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { cabecerasConSesion } from '../lib/importar';
import { Button, Card } from '../components/ui';

type Resultado = {
  ok: boolean;
  id?: string;
  titulo?: string;
  slug?: string | null;
  error?: string;
  largoAntes?: number;
  largoDespues?: number;
  vinetas?: number;
  costo?: number;
};

type Respuesta = {
  terminado?: boolean;
  faltan?: number;
  sin_texto?: number;
  ya_hechas?: number;
  no_se_pudieron?: number;
  siguiente?: string | null;
  total_con_link?: number;
  resultado?: Resultado;
};

async function pedir(modo: 'estado_relleno' | 'rehacer_una', saltar: string[] = []): Promise<Respuesta> {
  const res = await fetch('/api/generar-copy', {
    method: 'POST',
    headers: await cabecerasConSesion(),
    body: JSON.stringify({ modo, saltar }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `el servidor respondio ${res.status}`);
  return data;
}

export function CompletarFichas() {
  const [faltan, setFaltan] = useState<number | null>(null);
  const [estado, setEstado] = useState('Revisando cuantas faltan...');
  const [lineas, setLineas] = useState<Resultado[]>([]);
  const [corriendo, setCorriendo] = useState(false);
  // Una ref, no el estado: el bucle de abajo la lee en cada vuelta y necesita
  // ver el valor nuevo apenas Walter aprieta Pausar, no el de este render.
  const seguir = useRef(false);
  // Las que ya fallaron en esta corrida. Sin esto, una propiedad que falla
  // siempre vuelve a salir primera y el relleno gira sobre ella sin llegar
  // nunca a las demas. No se marcan como hechas en el servidor, asi que
  // manana se reintentan.
  const fallidas = useRef<Set<string>>(new Set());

  const revisar = useCallback(async () => {
    try {
      const d = await pedir('estado_relleno', [...fallidas.current]);
      setFaltan(d.faltan ?? 0);
      const noPudo = d.no_se_pudieron
        ? ` ${d.no_se_pudieron} no se pudieron y quedaron fuera de la cola.`
        : '';
      // Las que estan SIN NADA de texto van primeras en la cola y se avisan
      // aparte: son las unicas urgentes (el visitante abre la ficha y no lee
      // nada). Las demas ya tienen un texto que sirve, solo se mejora.
      const urgentes = d.sin_texto
        ? ` ${d.sin_texto} de esas estan SIN NINGUN texto y van primeras.`
        : '';
      setEstado(
        (d.faltan
          ? `Faltan ${d.faltan} fichas por completar${d.ya_hechas ? ` (${d.ya_hechas} ya listas)` : ''}.`
          : 'No queda ninguna ficha en la cola.') + urgentes + noPudo,
      );
    } catch (e) {
      setEstado('No se pudo revisar: ' + (e as Error).message);
    }
  }, []);

  useEffect(() => { void revisar(); }, [revisar]);

  async function alternar() {
    if (corriendo) {
      seguir.current = false;
      setCorriendo(false);
      setEstado('Pausado. Lo que ya se hizo quedo guardado.');
      return;
    }
    seguir.current = true;
    setCorriendo(true);
    let hechas = 0;
    let conProblema = 0;
    let costo = 0;

    while (seguir.current) {
      setEstado(`Trabajando... ${hechas} listas${conProblema ? `, ${conProblema} con problema` : ''}.`);
      let d: Respuesta;
      try {
        d = await pedir('rehacer_una', [...fallidas.current]);
      } catch (e) {
        setLineas((l) => [{ ok: false, error: 'Se corto: ' + (e as Error).message }, ...l]);
        break;
      }
      if (d.terminado) {
        setLineas((l) => [{ ok: true, titulo: 'No quedan fichas por completar.' }, ...l]);
        break;
      }
      const r = d.resultado || { ok: false, error: 'el servidor no devolvio resultado' };
      setLineas((l) => [r, ...l]);
      if (r.ok) {
        hechas += 1;
        costo += r.costo || 0;
      } else {
        if (r.id) fallidas.current.add(r.id);
        conProblema += 1;
        // Una que falla no detiene al resto, pero tampoco queda marcada como
        // hecha: la proxima pasada la vuelve a intentar.
        if (conProblema >= 5 && hechas === 0) {
          setLineas((l) => [
            { ok: false, error: 'Se detuvo: fallaron 5 seguidas sin ninguna bien. Revisa el error de arriba.' },
            ...l,
          ]);
          break;
        }
      }
      if (d.faltan === 0) break;
    }

    seguir.current = false;
    setCorriendo(false);
    setEstado(
      `${hechas} fichas completadas${conProblema ? `, ${conProblema} con problema` : ''}`
      + (costo ? ` - costo $${costo.toFixed(2)}` : ''),
    );
    void revisar();
  }

  // Si no falta ninguna y no hubo nada que mostrar, el bloque no se dibuja.
  if (faltan === 0 && !lineas.length) return null;

  return (
    <Card className="space-y-3 border-2 border-dashed border-gold/60 p-4">
      <div>
        <h2 className="font-serif text-base font-bold text-navy">Completar las fichas viejas</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Las fichas importadas antes quedaron con una descripcion de dos o tres oraciones. Esto
          vuelve a leer la pagina de RE/MAX de cada una y la reescribe completa, con secciones,
          medidas y amenidades. <strong>Guarda el texto anterior antes de cambiarlo</strong>, asi
          que si alguna sale peor se puede devolver.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="gold" onClick={alternar} disabled={faltan === 0 && !corriendo}>
          <i className={corriendo ? 'fas fa-pause' : 'fas fa-wand-magic-sparkles'} />
          {corriendo ? 'Pausar' : lineas.length ? 'Seguir' : 'Empezar'}
        </Button>
        <span className="text-xs text-slate-500">{estado}</span>
      </div>

      {lineas.length > 0 && (
        <div className="max-h-80 space-y-1 overflow-y-auto rounded-md bg-slate-50 p-2.5 text-xs leading-relaxed">
          {lineas.map((r, i) => (
            <div key={i} className="border-b border-slate-200 py-1 last:border-0">
              {r.ok ? (
                <span>
                  <span className="text-emerald-600">&#10003;</span>{' '}
                  <strong className="text-slate-700">{r.titulo}</strong>
                  {r.largoDespues ? (
                    <> &mdash; de {r.largoAntes} a {r.largoDespues} letras, {r.vinetas} vinetas</>
                  ) : null}
                  {r.slug ? (
                    <>
                      {' '}&middot;{' '}
                      <a
                        href={`/propiedad/${r.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 underline"
                      >
                        ver ficha
                      </a>
                    </>
                  ) : null}
                </span>
              ) : (
                <span>
                  <span className="text-amber-600">&#9888;</span>{' '}
                  <strong className="text-slate-700">{r.titulo || 'una propiedad'}</strong>
                  {' '}&mdash; {r.error}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
