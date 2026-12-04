// Helpers partilhados pelas funções serverless (Node, ESM).
// Banco: Neon Postgres via driver HTTP (@neondatabase/serverless).
// Auth: token assinado com HMAC-SHA256 (SESSION_SECRET), válido por 30 dias.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';

// Catálogo embutido (mesmo conteúdo de data/catalog.json): as funções
// serverless não devem depender de leitura de arquivo fora de api/.
export const catalog = {
  hospitals: [
    { city: 'Fortaleza - CE', code: 'HUC' },
    { city: 'Fortaleza - CE', code: 'HELV' },
    { city: 'Fortaleza - CE', code: 'LCF' },
    { city: 'Fortaleza - CE', code: 'HPM' },
    { city: 'Teresina - PI', code: 'HGV' },
    { city: 'Teresina - PI', code: 'HUT' },
    { city: 'Teresina - PI', code: 'UPA Renascença' },
    { city: 'Teresina - PI', code: 'UPA Promorar' },
    { city: 'Teresina - PI', code: 'UPA Satélite' },
    { city: 'Teresina - PI', code: 'Dirceu' },
    { city: 'Teresina - PI', code: 'Monte Castelo' },
    { city: 'Teresina - PI', code: 'Buenos Aires' },
    { city: 'Teresina - PI', code: 'Wall Ferraz' },
  ],
  sectors: [
    { hospital: 'HUC', sector: 'Triagem', equipment: 'GEM 3500' },
    { hospital: 'HUC', sector: '2º Andar Torre A', equipment: 'GEM 3500' },
    { hospital: 'HUC', sector: '2º Andar Torre B', equipment: 'GEM 3500' },
    { hospital: 'HUC', sector: '2º Andar Torre C (Cardio Ped)', equipment: 'GEM 5000' },
    { hospital: 'HUC', sector: 'Centro Cirúrgico', equipment: 'GEM 3500' },
    { hospital: 'HELV', sector: '2º Anexo', equipment: 'GEM 3500' },
    { hospital: 'HELV', sector: '6º Andar', equipment: 'GEM 3500' },
    { hospital: 'HELV', sector: '7º Andar', equipment: 'GEM 3500' },
    { hospital: 'LCF', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'HPM', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'HGV', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'HGV', sector: 'UTI 3', equipment: 'GEM 3500' },
    { hospital: 'HGV', sector: 'Centro Cirúrgico', equipment: 'GEM 3500' },
    { hospital: 'HUT', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'UPA Renascença', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'UPA Promorar', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'UPA Satélite', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'Dirceu', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'Monte Castelo', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'Buenos Aires', sector: 'Laboratório', equipment: 'GEM 3500' },
    { hospital: 'Wall Ferraz', sector: 'UTI', equipment: 'GEM 3500' },
  ],
};

export const USERS = [
  { name: 'Fabrício de Oliveira', env: 'PASSWORD_FABRICIO' },
  { name: 'Ygor Ricarte', env: 'PASSWORD_YGOR' },
  { name: 'Jairo Arraes', env: 'PASSWORD_JAIRO' },
];

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    const e = new Error('Banco de dados não configurado (DATABASE_URL ausente). Crie o Neon Postgres na Vercel e faça o deploy novamente.');
    e.status = 503;
    throw e;
  }
  return neon(url);
}

export async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS exchanges (
    id TEXT PRIMARY KEY,
    date DATE NOT NULL,
    hospital TEXT NOT NULL,
    city TEXT NOT NULL,
    sector TEXT NOT NULL,
    equipment TEXT NOT NULL,
    model TEXT NOT NULL,
    cartridge_type TEXT,
    launcher TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS user_passwords (
    name TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL
  )`;
  await sql`CREATE TABLE IF NOT EXISTS sectors (
    hospital TEXT NOT NULL,
    sector TEXT NOT NULL,
    equipment TEXT NOT NULL,
    PRIMARY KEY (hospital, sector)
  )`;
  // Catálogo inicial (21 setores) — insere só uma vez, quando a tabela está vazia.
  const count = await sql`SELECT count(*)::int AS n FROM sectors`;
  if (count[0].n === 0) {
    for (const s of catalog.sectors) {
      await sql`INSERT INTO sectors (hospital, sector, equipment)
        VALUES (${s.hospital}, ${s.sector}, ${s.equipment})
        ON CONFLICT (hospital, sector) DO NOTHING`;
    }
  }
}

function b64url(buf) {
  return Buffer.from(buf).toString('base64url');
}
function sign(payload) {
  const secret = process.env.SESSION_SECRET || '';
  return createHmac('sha256', secret).update(payload).digest('base64url');
}

export function makeToken(userName) {
  const payload = b64url(JSON.stringify({ u: userName, exp: Date.now() + 30 * 24 * 3600 * 1000 }));
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(req) {
  const secret = process.env.SESSION_SECRET;
  const auth = req.headers?.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!secret || !token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.u || !data.exp || data.exp < Date.now()) return null;
    if (!USERS.some((u) => u.name === data.u)) return null;
    return data.u;
  } catch {
    return null;
  }
}

export function hashPassword(pw) {
  return createHmac('sha256', 'troca-de-cartucho').update(String(pw)).digest('hex');
}

// A senha pode ser trocada pelo próprio usuário no app: a nova senha fica
// guardada (com hash) na tabela user_passwords e passa a valer no lugar da
// senha inicial da variável de ambiente.
export async function getStoredPasswordHash(userName) {
  try {
    const sql = getDb();
    const rows = await sql`SELECT password_hash FROM user_passwords WHERE name = ${userName}`;
    if (rows.length) return rows[0].password_hash;
  } catch {}
  const user = USERS.find((u) => u.name === userName);
  const expected = user ? process.env[user.env] : '';
  return expected ? hashPassword(expected) : '';
}

export async function checkPassword(userName, password) {
  const user = USERS.find((u) => u.name === userName);
  if (!user) return false;
  const expectedHash = await getStoredPasswordHash(userName);
  if (!expectedHash) return false;
  const a = Buffer.from(hashPassword(password));
  const b = Buffer.from(expectedHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setPassword(userName, newPassword) {
  const sql = getDb();
  await ensureSchema(sql);
  await sql`INSERT INTO user_passwords (name, password_hash)
    VALUES (${userName}, ${hashPassword(newPassword)})
    ON CONFLICT (name) DO UPDATE SET password_hash = ${hashPassword(newPassword)}`;
}

export function json(res, status, body) {
  res.status(status).json(body);
  return res;
}

export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}

export function requireAuth(req, res) {
  const user = verifyToken(req);
  if (!user) {
    json(res, 401, { error: 'Não autenticado. Faça login novamente.' });
    return { user: null, error: true };
  }
  return { user };
}
