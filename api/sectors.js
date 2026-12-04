// POST /api/sectors — cadastra um setor novo num hospital.
// { hospital, sector, equipment } — equipamento: GEM 3500 ou GEM 5000.
// Requer login.
import { ensureSchema, getDb, json, readJson, requireAuth } from './_lib.js';

export default async function handler(req, res) {
  const { error } = requireAuth(req, res);
  if (error) return error;
  if (req.method !== 'POST') return json(res, 405, { error: 'Método não permitido.' });
  const { hospital, sector, equipment } = await readJson(req);
  if (!hospital || !sector || !['GEM 3500', 'GEM 5000'].includes(equipment)) {
    return json(res, 400, { error: 'Informe hospital, setor e equipamento (GEM 3500 ou GEM 5000).' });
  }
  try {
    const sql = getDb();
    await ensureSchema(sql);
    await sql`INSERT INTO sectors (hospital, sector, equipment)
      VALUES (${hospital}, ${sector}, ${equipment})
      ON CONFLICT (hospital, sector) DO UPDATE SET equipment = ${equipment}`;
    return json(res, 201, { ok: true });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message || 'Erro ao salvar o setor.' });
  }
}

export const config = { runtime: 'nodejs' };
