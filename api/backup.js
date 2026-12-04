// GET /api/backup — baixa todos os dados cadastrados em JSON
// (trocas + setores), para o usuário guardar como cópia de segurança.
// Requer login.
import { ensureSchema, getDb, json, requireAuth } from './_lib.js';

export default async function handler(req, res) {
  const { user, error } = requireAuth(req, res);
  if (error) return error;
  if (req.method !== 'GET') return json(res, 405, { error: 'Método não permitido.' });
  try {
    const sql = getDb();
    await ensureSchema(sql);
    const exchanges = await sql`SELECT id, to_char(date, 'YYYY-MM-DD') AS date, hospital, city, sector,
      equipment, model, cartridge_type AS "cartridgeType", launcher
      FROM exchanges ORDER BY date, id`;
    const sectors = await sql`SELECT hospital, sector, equipment FROM sectors ORDER BY hospital, sector`;
    return json(res, 200, {
      app: 'Troca de Cartucho',
      exportedAt: new Date().toISOString(),
      exportedBy: user,
      totalExchanges: exchanges.length,
      exchanges,
      sectors,
    });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message || 'Erro ao gerar o backup.' });
  }
}

export const config = { runtime: 'nodejs' };
