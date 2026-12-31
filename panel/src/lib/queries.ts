import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { limpiarTitulo } from './revisarFicha';
import { cabecerasConSesion } from './importar';
import type { CreditoIa, DetalleIa, GastoVercel, CaptacionCampos, CaptacionDueno, CamposContratoBorrador, Carta, ContratoBorrador, ContratoComercializacion, ContratoEstado, Estado, Interes, ItemInventario, KycClienteTipo, KycEstado, KycSolicitud, LeadConContacto, NuevoOfertaBorrador, OfertaBorrador, Origen, Propiedad, PropiedadContacto, TipoListado } from './types';

const LEAD_COLS_BASE =
  'id,origen,interes,propiedad_referencia,estado,notas,created_at,contactos(nombre,telefono,correo)';

export function useLeads() {
  return useQuery({
    queryKey: ['leads'],
    queryFn: async (): Promise<LeadConContacto[]> => {
      // Las columnas opcionales dependen de migraciones que Walter aplica a mano: si
      // alguna falta, PostgREST responde 400 -> se prueba el select siguiente, más corto.
      const CALIF = 'fecha_ingreso,presupuesto,plazo,proposito,prioridad,formulario';
      const selects = [
        `${LEAD_COLS_BASE},oferta_pdf_path,campana,pagina,${CALIF}`,
        `${LEAD_COLS_BASE},oferta_pdf_path,campana,pagina`,
        `${LEAD_COLS_BASE},oferta_pdf_path`,
        LEAD_COLS_BASE,
      ];
      let ultimoError: unknown = null;
      for (const sel of selects) {
        const res = await supabase.from('leads').select(sel).order('created_at', { ascending: false });
        if (!res.error) {
          // El select es dinámico, así que las filas llegan sin tipo: se normalizan
          // acá poniendo en null las columnas que ese select no trajo.
          const filas = (res.data ?? []) as unknown as Record<string, unknown>[];
          return filas.map((l) => ({
            oferta_pdf_path: null, campana: null, pagina: null,
            fecha_ingreso: null, presupuesto: null, plazo: null,
            proposito: null, prioridad: null, formulario: null, ...l,
          })) as unknown as LeadConContacto[];
        }
        ultimoError = res.error;
      }
      throw ultimoError;
    },
    staleTime: 15_000,
  });
}

export function useUpdateLeadEstado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, estado }: { id: string; estado: Estado }) => {
      const { error } = await supabase
        .from('leads')
        .update({ estado, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] }),
  });
}

export function useAddNota() {
  return useMutation({
    mutationFn: async ({ leadId, detalle }: { leadId: string; detalle: string }) => {
      const { error } = await supabase
        .from('actividades')
        .insert({ lead_id: leadId, tipo: 'nota', detalle });
      if (error) throw error;
    },
  });
}

export function useDeleteLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('leads').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] }),
  });
}

export interface NuevoLead {
  nombre: string;
  telefono: string;
  origen: Origen;
  interes: Interes;
  referencia: string;
}

export function useAddLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: NuevoLead) => {
      const contactoId =
        window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const c = await supabase
        .from('contactos')
        .insert({ id: contactoId, nombre: v.nombre, telefono: v.telefono || null });
      if (c.error) throw c.error;
      const l = await supabase.from('leads').insert({
        contacto_id: contactoId,
        origen: v.origen,
        interes: v.interes,
        propiedad_referencia: v.referencia || null,
      });
      if (l.error) throw l.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leads'] }),
  });
}

export async function ofertaSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('ofertas')
    .createSignedUrl(path, 120, { download: 'carta.pdf' });
  if (error || !data) throw error ?? new Error('No se pudo generar el enlace');
  return data.signedUrl;
}

// ---------- Propiedades ----------
// slug lo genera un trigger en la base a partir del título -- nunca se
// manda a mano. id/created_at/updated_at los pone Supabase.
export type PropiedadCampos = Omit<Propiedad, 'id' | 'slug' | 'created_at' | 'updated_at'>;

export function usePropiedades() {
  return useQuery({
    queryKey: ['propiedades'],
    queryFn: async (): Promise<Propiedad[]> => {
      const { data, error } = await supabase
        .from('propiedades')
        .select('*')
        .order('orden', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15_000,
  });
}

export function useCreatePropiedad() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: PropiedadCampos): Promise<string> => {
      // El título se guarda siempre limpio (ver revisar-ficha.js): así no
      // vuelven los "LIBERATD", "Se Vende |" y mayúsculas sueltas.
      const { data, error } = await supabase
        .from('propiedades')
        .insert({ ...v, titulo: limpiarTitulo(v.titulo) })
        .select('id')
        .single();
      // 23505 = unique_violation. El único índice único con el que se puede
      // chocar acá es propiedades_id_externo_publicada_idx, o sea: esta
      // propiedad de RE/MAX ya está publicada. Sin este mensaje el panel
      // mostraba el error crudo de Postgres, que no le dice nada a Walter.
      if (error?.code === '23505') {
        throw new Error(
          'Esta propiedad ya está publicada en el sitio (mismo ID de RE/MAX). ' +
            'Buscala en Propiedades y editá la que ya existe, en vez de subirla de nuevo.',
        );
      }
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['propiedades'] }),
  });
}

export function useUpdatePropiedad() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, campos }: { id: string; campos: PropiedadCampos }) => {
      const { error } = await supabase
        .from('propiedades')
        .update({ ...campos, titulo: limpiarTitulo(campos.titulo), updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['propiedades'] }),
  });
}

export function useTogglePublicada() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, publicada }: { id: string; publicada: boolean }) => {
      const { error } = await supabase
        .from('propiedades')
        .update({ publicada, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['propiedades'] }),
  });
}

// Marca o desmarca una propiedad como captación propia. Va por su propia
// mutación (y no por useUpdatePropiedad) para que el botón de la estrella no
// tenga que mandar el formulario completo.
export function useToggleCaptacionPropia() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, captacion_propia }: { id: string; captacion_propia: boolean }) => {
      const { error } = await supabase
        .from('propiedades')
        .update({ captacion_propia, updated_at: new Date().toISOString() })
        .eq('id', id);
      // Mientras la migración 20261126000000 no esté aplicada, la columna no
      // existe y Postgres responde 42703. Sin esto el error que ve Walter es
      // "column does not exist", que no le dice qué tiene que hacer.
      if (error?.code === '42703') {
        throw new Error(
          'Falta aplicar la migración de "Mis Propiedades" en el SQL Editor de Supabase (20261126000000_propiedades_captacion_propia.sql).',
        );
      }
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['propiedades'] }),
  });
}

export function useDeletePropiedad() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('propiedades').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['propiedades'] }),
  });
}

// ---------- KYC / Cumplimiento ----------
// numero/oficina/solicitante/estado los pone la base (trigger + default).
export interface NuevoKyc {
  cliente_tipo: KycClienteTipo;
  cliente_nombre: string;
  cliente_correo: string | null;
  motivo_diligencia: string;
  doc_frontal_path: string | null;
  doc_reverso_path: string | null;
}

export function useKyc() {
  return useQuery({
    queryKey: ['kyc'],
    queryFn: async (): Promise<KycSolicitud[]> => {
      const { data, error } = await supabase
        .from('kyc_solicitudes')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15_000,
  });
}

export function useCreateKyc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: NuevoKyc): Promise<KycSolicitud> => {
      const { data, error } = await supabase.from('kyc_solicitudes').insert(v).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kyc'] }),
  });
}

export function useUpdateKycEstado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, estado }: { id: string; estado: KycEstado }) => {
      const { error } = await supabase
        .from('kyc_solicitudes')
        .update({ estado, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kyc'] }),
  });
}

export function useDeleteKyc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('kyc_solicitudes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kyc'] }),
  });
}

// ---------- Contratos de comercialización ----------
// id/numero/estado/completado_at/pdf_path/vendedor_firma_* los pone la base
// o el vendedor al firmar (contrato-firma.html) -- acá solo se manda lo que
// completa el corredor al crear el contrato.
export interface NuevoContrato {
  id: string;
  fecha_acuerdo: string;
  vendedor_nombre: string;
  corredor_nombre: string;
  propiedad_descripcion: string;
  propiedad_registro: string | null;
  propiedad_direccion: string | null;
  propiedad_gravamenes: string | null;
  propiedad_certificado: string | null;
  precio_lista: number;
  tipo_listado: TipoListado;
  comision_porcentaje: number;
  comision_incluye_iva: boolean;
  plazo_meses: number;
  plazo_inicio: string;
  plazo_fin: string;
  periodo_proteccion_dias: number;
  inventario: ItemInventario[];
  notas: string | null;
  corredor_firma_path: string;
}

export function useContratos() {
  return useQuery({
    queryKey: ['contratos'],
    queryFn: async (): Promise<ContratoComercializacion[]> => {
      const { data, error } = await supabase
        .from('contratos_comercializacion')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15_000,
  });
}

export function useCreateContrato() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: NuevoContrato): Promise<ContratoComercializacion> => {
      const { data, error } = await supabase.from('contratos_comercializacion').insert(v).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contratos'] }),
  });
}

export function useUpdateContratoEstado() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, estado }: { id: string; estado: ContratoEstado }) => {
      const { error } = await supabase
        .from('contratos_comercializacion')
        .update({ estado, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contratos'] }),
  });
}

export function useDeleteContrato() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('contratos_comercializacion').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contratos'] }),
  });
}

// ---------- Borradores de contrato ----------
export function useContratoBorradores() {
  return useQuery({
    queryKey: ['contrato-borradores'],
    queryFn: async (): Promise<ContratoBorrador[]> => {
      const { data, error } = await supabase
        .from('contrato_borradores')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15_000,
  });
}

export function useCreateContratoBorrador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { nombre: string; campos: CamposContratoBorrador }) => {
      const { error } = await supabase.from('contrato_borradores').insert(v);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contrato-borradores'] }),
  });
}

export function useDeleteContratoBorrador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('contrato_borradores').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contrato-borradores'] }),
  });
}

// ---------- Archivo de cartas (ofertas de compra y de venta / aceptaciones / contraofertas) ----------
// Las inserta el servidor desde /api/lead con service_role; acá solo se
// leen y se borran. El PDF vive en el bucket "ofertas" bajo "cartas/".
export function useCartas() {
  return useQuery({
    queryKey: ['cartas'],
    queryFn: async (): Promise<Carta[]> => {
      const { data, error } = await supabase
        .from('cartas')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15_000,
  });
}

export function useDeleteCarta() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('cartas').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cartas'] }),
  });
}

// ---------- Borradores de carta de oferta ----------
// Plantilla por propiedad: precarga el inmueble, el precio de lista, la forma
// de pago y el listado de bienes o generalidades en carta-oferta.html.
export function useOfertaBorradores() {
  return useQuery({
    queryKey: ['oferta-borradores'],
    queryFn: async (): Promise<OfertaBorrador[]> => {
      const { data, error } = await supabase
        .from('oferta_borradores')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 30_000,
  });
}

export function useCreateOfertaBorrador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: NuevoOfertaBorrador): Promise<OfertaBorrador> => {
      const { data, error } = await supabase.from('oferta_borradores').insert(v).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['oferta-borradores'] }),
  });
}

export function useUpdateOfertaBorrador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, campos }: { id: string; campos: NuevoOfertaBorrador }) => {
      // select() para detectar el caso en que RLS filtra la fila y el update
      // no cambia nada sin devolver error.
      const { data, error } = await supabase
        .from('oferta_borradores')
        .update(campos)
        .eq('id', id)
        .select();
      if (error) throw error;
      if (!data || !data.length) {
        throw new Error('No se guardó el cambio: falta la política que permite editar borradores en Supabase.');
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['oferta-borradores'] }),
  });
}

export function useDeleteOfertaBorrador() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('oferta_borradores').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['oferta-borradores'] }),
  });
}

// ---------- A quién llamar por cada propiedad ----------
// Una sola consulta para todas las filas, indexada por propiedad_id: la
// lista de propiedades muestra el agente en cada renglón y pedir una fila
// por renglón serían 90 consultas.
//
// La tabla la crea una migración que Walter aplica a mano en el SQL Editor.
// Mientras no la haya corrido, PostgREST responde PGRST205 ("no existe esa
// tabla"). Eso NO debe romper la página -- pero tampoco puede quedar como
// un mapa vacío a secas: si se confunde "no hay datos todavía" con "falta
// la tabla", el botón de traerlos deja apretar y falla 90 veces seguidas
// sin decir por qué. Por eso el estado viaja aparte, en `faltaTabla`.
export interface ContactosPropiedad {
  porId: Map<string, PropiedadContacto>;
  faltaTabla: boolean;
}

const SIN_TABLA = '42P01'; // relation does not exist
const SIN_TABLA_POSTGREST = 'PGRST205'; // la tabla no está en el caché de esquema

export function useContactosPropiedad() {
  return useQuery({
    queryKey: ['propiedades_contacto'],
    queryFn: async (): Promise<ContactosPropiedad> => {
      const { data, error } = await supabase.from('propiedades_contacto').select('*');
      const porId = new Map<string, PropiedadContacto>();
      if (error) {
        const falta = error.code === SIN_TABLA || error.code === SIN_TABLA_POSTGREST
          || /propiedades_contacto/.test(error.message || '');
        return { porId, faltaTabla: falta };
      }
      for (const fila of (data ?? []) as PropiedadContacto[]) porId.set(fila.propiedad_id, fila);
      return { porId, faltaTabla: false };
    },
    staleTime: 60_000,
  });
}

export type ContactoCampos = Partial<Omit<PropiedadContacto, 'propiedad_id' | 'updated_at'>>;

// Un upsert y no un update: la primera vez la fila no existe todavía.
export function useGuardarContacto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ propiedadId, campos }: { propiedadId: string; campos: ContactoCampos }) => {
      const { error } = await supabase
        .from('propiedades_contacto')
        .upsert(
          { propiedad_id: propiedadId, ...campos, updated_at: new Date().toISOString() },
          { onConflict: 'propiedad_id' },
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['propiedades_contacto'] }),
  });
}

// ---------- Captación: dueños que venden por su cuenta ----------
export function useCaptacion() {
  return useQuery({
    queryKey: ['captacion'],
    queryFn: async (): Promise<CaptacionDueno[]> => {
      const { data, error } = await supabase.from('captacion').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15_000,
    retry: false,
  });
}

export function useGuardarCaptacion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, campos }: { id?: string; campos: Partial<CaptacionCampos> }) => {
      const { data, error } = id
        ? await supabase.from('captacion').update(campos).eq('id', id).select('id')
        : await supabase.from('captacion').insert(campos).select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('No se guardó el cambio.');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['captacion'] }),
  });
}

export function useBorrarCaptacion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('captacion').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['captacion'] }),
  });
}

// Crédito de la IA de la web: saldo real, calculado en el servidor.
export function useCreditoIa() {
  return useQuery({
    queryKey: ['credito-ia', 'saldo'],
    queryFn: async (): Promise<CreditoIa> => {
      const r = await fetch('/api/extraer-datos?credito=1', { headers: await cabecerasConSesion(), cache: 'no-store' });
      const j = await r.json().catch(() => null);
      if (!r.ok || typeof j?.saldo !== 'number') throw new Error(j?.error || 'El servidor no respondió');
      return j as CreditoIa;
    },
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
    // Sin internet también tiene que fallar y avisar, no quedarse en pausa
    // mostrando el número anterior.
    networkMode: 'always',
    retry: false,
  });
}

export function useDetalleIa() {
  return useQuery({
    queryKey: ['credito-ia', 'detalle'],
    queryFn: async (): Promise<DetalleIa> => {
      const { data, error } = await supabase.rpc('ia_saldo');
      if (error) throw error;
      return data as DetalleIa;
    },
    staleTime: 60_000,
    retry: false,
  });
}

export function useAnotarRecargaIa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (monto: number) => {
      const { error } = await supabase.from('ia_credito').insert({ tipo: 'recarga', monto });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['credito-ia'] }),
  });
}

// Gasto de Vercel del ciclo actual. Vercel lo informa por día, así que basta
// con consultarlo cada hora.
export function useGastoVercel() {
  return useQuery({
    queryKey: ['gasto-vercel'],
    queryFn: async (): Promise<GastoVercel> => {
      const r = await fetch('/api/extraer-datos?vercel=1', { headers: await cabecerasConSesion(), cache: 'no-store' });
      const j = await r.json().catch(() => null);
      if (!r.ok || typeof j?.factura !== 'number') throw new Error(j?.error || 'El servidor no respondió');
      return j as GastoVercel;
    },
    staleTime: 60 * 60_000,
    networkMode: 'always',
    retry: false,
  });
}
