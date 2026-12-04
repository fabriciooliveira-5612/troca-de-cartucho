// /api/exchanges — o coração do app (requer login em tudo).
// GET  ?city=&hospital=&sector=&from=&to=  -> lista (mais recentes primeiro)
// POST { hospital, sector, equipment, date, model, cartridgeType } -> cria
//      O lançador é SEMPRE o usuário logado (nunca o que vier no corpo).
// DELETE ?id= -> exclui um registro (com confirmação no frontend).
import { ensureSchema, getDb, json, readJson, requireAuth } from './_lib.js';

function toIso(d) {
  if (!d) return null;
  const s = String(d);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

export default async function handler(req, res) {
  const { user, error } = requireAuth(req, res);
  if (error) return error;
  try {
    const sql = getDb();
    await ensureSchema(sql);

    if (req.method === 'GET') {
      const q = req.query || {};
      const city = q.city || '';
      const hospital = q.hospital || '';
      const sector = q.sector || '';
      const from = toIso(q.from);
      const to = toIso(q.to);
      // A base é pequena (356 registros iniciais); filtrar em JS evita
      // montar SQL dinâmico e mantém a query parametrizada e simples.
      const all = await sql`SELECT id, to_char(date, 'YYYY-MM-DD') AS date, hospital, city, sector,
        equipment, model, cartridge_type AS "cartridgeType", launcher
        FROM exchanges ORDER BY date DESC, created_at DESC LIMIT 5000`;
      const rows = all.filter((r) =>
        (!city || r.city === city) &&
        (!hospital || r.hospital === hospital) &&
        (!sector || r.sector === sector) &&
        (!from || r.date >= from) &&
        (!to || r.date <= to));
      return json(res, 200, { exchanges: rows });
    }

    if (req.method === 'POST') {
      const b = await readJson(req);
      const date = toIso(b.date);
      const validModels = ['N - Novo', 'R - Renovado'];
      const validTypes = ['150', '300', '450', null, ''];
      if (!b.hospital || !b.sector || !b.equipment || !date || !validModels.includes(b.model)) {
        return json(res, 400, { error: 'Preencha hospital, setor, equipamento, data e modelo.' });
      }
      if (!validTypes.includes(b.cartridgeType ?? null)) {
        return json(res, 400, { error: 'Tipo de cartucho inválido (150, 300 ou 450).' });
      }
      const cityRow = await sql`SELECT city FROM (VALUES
        ('HUC','Fortaleza - CE'),('HELV','Fortaleza - CE'),('LCF','Fortaleza - CE'),('HPM','Fortaleza - CE'),
        ('HGV','Teresina - PI'),('HUT','Teresina - PI'),('UPA Renascença','Teresina - PI'),
        ('UPA Promorar','Teresina - PI'),('UPA Satélite','Teresina - PI'),('Dirceu','Teresina - PI'),
        ('Monte Castelo','Teresina - PI'),('Buenos Aires','Teresina - PI'),('Wall Ferraz','Teresina - PI')
      ) AS h(hospital, city) WHERE hospital = ${b.hospital}`;
      const city = cityRow[0]?.city || '';
      const id = `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      await sql`INSERT INTO exchanges
        (id, date, hospital, city, sector, equipment, model, cartridge_type, launcher)
        VALUES (${id}, ${date}, ${b.hospital}, ${city}, ${b.sector}, ${b.equipment},
                ${b.model}, ${b.cartridgeType || null}, ${user})`;
      return json(res, 201, { ok: true, id });
    }

    if (req.method === 'DELETE') {
      const id = (req.query && req.query.id) || '';
      if (!id) return json(res, 400, { error: 'Informe o id do registro.' });
      await sql`DELETE FROM exchanges WHERE id = ${id}`;
      return json(res, 200, { ok: true });
    }

    return json(res, 405, { error: 'Método não permitido.' });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message || 'Erro no servidor.' });
  }
}

export const config = { runtime: 'nodejs' };
