// POST /api/change-password — troca a senha do usuário logado.
// { currentPassword, newPassword } — a nova senha passa a valer no lugar
// da senha inicial; fica guardada com hash no banco (tabela user_passwords).
// Requer login.
import { checkPassword, ensureSchema, getDb, json, readJson, requireAuth, setPassword } from './_lib.js';

export default async function handler(req, res) {
  const { user, error } = requireAuth(req, res);
  if (error) return error;
  if (req.method !== 'POST') return json(res, 405, { error: 'Método não permitido.' });
  const { currentPassword, newPassword } = await readJson(req);
  if (!currentPassword || !newPassword) return json(res, 400, { error: 'Informe a senha atual e a nova senha.' });
  if (String(newPassword).length < 8) return json(res, 400, { error: 'A nova senha precisa ter pelo menos 8 caracteres.' });
  if (String(newPassword) === String(currentPassword)) return json(res, 400, { error: 'A nova senha precisa ser diferente da atual.' });
  try {
    const sql = getDb();
    await ensureSchema(sql);
    if (!(await checkPassword(user, currentPassword))) {
      return json(res, 401, { error: 'Senha atual incorreta. Confira e tente de novo.' });
    }
    await setPassword(user, String(newPassword));
    return json(res, 200, { ok: true });
  } catch (e) {
    return json(res, e.status || 500, { error: e.message || 'Erro ao trocar a senha.' });
  }
}

export const config = { runtime: 'nodejs' };
