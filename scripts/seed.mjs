// Seed do banco: cria as tabelas e importa os 356 registros de data/seed.json.
// Uso (uma vez, depois de configurar DATABASE_URL no .env.local):
//   npm run seed        (ou: node scripts/seed.mjs)
// Idempotente: registros já existentes (mesmo id) não são duplicados.
// Os registros importados NÃO têm tipo de cartucho (cartridge_type = NULL),
// exatamente como no vídeo — nenhum tipo é inventado.
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { neon } from '@neondatabase/serverless';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL não definida. Copie .env.example para .env.local e preencha.');
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const seed = JSON.parse(readFileSync(join(root, 'data', 'seed.json'), 'utf8'));
const catalog = JSON.parse(readFileSync(join(root, 'data', 'catalog.json'), 'utf8'));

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
await sql`CREATE TABLE IF NOT EXISTS sectors (
  hospital TEXT NOT NULL,
  sector TEXT NOT NULL,
  equipment TEXT NOT NULL,
  PRIMARY KEY (hospital, sector)
)`;

for (const s of catalog.sectors) {
  await sql`INSERT INTO sectors (hospital, sector, equipment)
    VALUES (${s.hospital}, ${s.sector}, ${s.equipment})
    ON CONFLICT (hospital, sector) DO NOTHING`;
}

let inserted = 0;
for (const r of seed) {
  const res = await sql`INSERT INTO exchanges
    (id, date, hospital, city, sector, equipment, model, cartridge_type, launcher)
    VALUES (${r.id}, ${r.date}, ${r.hospital}, ${r.city}, ${r.sector}, ${r.equipment},
            ${r.model}, ${r.cartridgeType}, ${r.launcher})
    ON CONFLICT (id) DO NOTHING RETURNING id`;
  if (res.length) inserted += 1;
}

const total = await sql`SELECT count(*)::int AS n FROM exchanges`;
const byModel = await sql`SELECT model, count(*)::int AS n FROM exchanges GROUP BY model`;
console.log(`Seed concluído: ${inserted} novos registros inseridos (arquivo tem ${seed.length}).`);
console.log(`Total no banco: ${total[0].n}. Por modelo:`, byModel);
