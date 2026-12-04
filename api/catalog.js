// GET /api/catalog — hospitais e setores (inclui setores novos cadastrados).
// Requer login.
import { catalog, ensureSchema, getDb, json, requireAuth } from './_lib.js';

export default async function handler(req, res) {
  const { user, error } = requireAuth(req, res);
  if (error) return error;
  try {
    const sql = getDb();
    await ensureSchema(sql);
    const rows = await sql`SELECT hospital, sector, equipment FROM sectors ORDER BY hospital, sector`;
    return json(res, 200, {
      user,
      hospitals: catalog.hospitals,
      sectors: rows.length ? rows : catalog.sectors,
    });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message || 'Erro ao carregar o catálogo.' });
  }
}

export const config = { runtime: 'nodejs' };
