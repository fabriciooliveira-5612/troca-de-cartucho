// POST /api/login — { name, password } -> { token, user }
// As senhas ficam SÓ nas variáveis de ambiente da Vercel (PASSWORD_*),
// nunca no código nem no frontend.
import { checkPassword, json, makeToken, readJson, USERS } from './_lib.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Método não permitido.' });
  const { name, password } = await readJson(req);
  if (!USERS.some((u) => u.name === name)) {
    return json(res, 401, { error: 'Escolha um dos três nomes.' });
  }
  if (!password || !(await checkPassword(name, password))) {
    return json(res, 401, { error: 'Senha incorreta. Confira e tente de novo.' });
  }
  return json(res, 200, { token: makeToken(name), user: name });
}

export const config = { runtime: 'nodejs' };
