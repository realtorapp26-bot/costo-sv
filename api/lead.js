// ============================================================
//  Costo SV — Registrar lead en el CRM (server-side, service_role)
//  Ruta: POST /api/lead
//
//  Reemplaza las escrituras directas del navegador a contactos/leads con
//  la clave anon (que dependen de sus políticas RLS). Esta función usa
//  SUPABASE_SERVICE_ROLE_KEY, que no pasa por RLS — inmune tanto a que
//  alguien rompa una política sin querer como a fallas de Supabase que
//  afecten específicamente la validación de JWT del rol anon.
//
//  Body (lead): { nombre, telefono, correo, origen, interes,
//                 propiedad_referencia, notas, actividad?: { tipo, detalle },
//                 pdf_base64? }
//  Devuelve: { contactoId, leadId, pdfPath }
//
//  Body (completar el teléfono de un lead de WhatsApp, cuando viene
//  completar_lead): ver lib/completarContacto.js.
//  Body (completar KYC, cuando viene kyc_caso_id): ver lib/guardarKyc.js.
//  Body (firmar contrato, cuando viene contrato_id): ver lib/guardarContrato.js.
//  GET ?contrato_id=... : lee un contrato para la página pública de firma
//  (ver lib/obtenerContrato.js) -- también comparte esta función.
//  Todo esto comparte esta misma función en vez de ser rutas /api propias
//  para no sumar funciones serverless -- el plan Hobby de Vercel tiene un
//  tope de 12 por deployment y ya estábamos justo en el límite.
//  Devuelve: { ok: true } (POST) o el contrato (GET)
// ============================================================

import { guardarLead } from '../lib/guardarLead.js';
import { completarContacto } from '../lib/completarContacto.js';
import { guardarKyc } from '../lib/guardarKyc.js';
import { guardarContrato } from '../lib/guardarContrato.js';
import { guardarCarta, TIPOS_CARTA } from '../lib/guardarCarta.js';
import { obtenerContrato } from '../lib/obtenerContrato.js';
import { obtenerBorradorOferta } from '../lib/obtenerBorradorOferta.js';
import { frenar, ipDe, permitir } from '../lib/limitarEnvios.js';
import { darMeGusta, leerMeGusta } from '../lib/meGusta.js';

export default async function handler(req, res) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    res.status(500).json({ error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en Vercel' });
    return;
  }

  // Corazones de las noticias (noticias.js). Van antes del freno de los
  // formularios y con el suyo propio: que alguien dé muchos "me gusta" no
  // puede impedir que entre un lead.
  const esMeGusta = req.method === 'GET' ? req.query?.me_gusta : req.method === 'POST' && req.body?.me_gusta;
  if (esMeGusta) {
    try {
      if (req.method === 'POST' && !permitir('mg:' + ipDe(req), 30)) {
        res.status(429).json({ error: 'Muchos seguidos. Probá en unos minutos.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(req.method === 'GET' ? await leerMeGusta(serviceKey) : await darMeGusta(req.body, serviceKey));
    } catch (err) {
      console.error('api/lead me_gusta:', err.message);
      res.status(err.estado || 503).json({ error: 'No disponible' });
    }
    return;
  }

  if (req.method === 'GET') {
    // Un solo borrador de carta de oferta, por su id exacto: es lo que pide
    // carta-oferta.html cuando el cliente abre el link ?borrador=<id>. Nunca
    // devuelve una lista -- ver lib/obtenerBorradorOferta.js.
    const borradorId = req.query?.borrador_id;
    if (borradorId) {
      try {
        res.status(200).json(await obtenerBorradorOferta(borradorId, serviceKey));
      } catch (err) {
        console.error('api/lead GET borrador:', err);
        res.status(404).json({ error: err.message });
      }
      return;
    }

    const contratoId = req.query?.contrato_id;
    if (!contratoId) {
      res.status(400).json({ error: 'Falta contrato_id' });
      return;
    }
    try {
      res.status(200).json(await obtenerContrato(contratoId, serviceKey));
    } catch (err) {
      console.error('api/lead GET:', err);
      res.status(404).json({ error: err.message });
    }
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido' });
    return;
  }

  // Esta ruta es pública por diseño (formularios, clic de WhatsApp, firma
  // de contratos y de KYC no tienen login), así que necesita un freno:
  // sin él un script podía inundar la tabla de leads y, sobre todo, el
  // teléfono de Walter con un aviso de Telegram por cada envío.
  // Los topes están muy por encima del uso real -- ver lib/limitarEnvios.js.
  if (!frenar(req, res)) return;

  try {
    const body = req.body || {};

    // Carta firmada (oferta de compra o de venta, aceptación, contraoferta):
    // va a su propio archivo, como los contratos. No crea lead ni contacto --
    // el pipeline de leads es para interesados que llegan del sitio, no para
    // documentos.
    if (body.carta) {
      if (!TIPOS_CARTA.includes(body.carta.tipo)) {
        res.status(400).json({ error: 'Tipo de carta inválido' });
        return;
      }
      res.status(200).json(await guardarCarta(body, serviceKey));
      return;
    }

    const resultado = body.completar_lead
      ? await completarContacto(body, serviceKey)
      : body.contrato_id
      ? await guardarContrato(body, serviceKey)
      : body.kyc_caso_id
      ? await guardarKyc(body, serviceKey)
      : await guardarLead(body, serviceKey);
    res.status(200).json(resultado);
  } catch (err) {
    console.error('api/lead:', err);
    res.status(502).json({ error: err.message });
  }
}
