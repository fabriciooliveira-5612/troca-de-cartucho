# Troca de Cartucho — site standalone (Vercel + Neon Postgres)

Recriação do site Troca de Cartucho (original em `gem-cartridge-compass.lovable.app`, no Lovable) como site próprio, com **link público e login**, para Fabrício de Oliveira, Ygor Ricarte e Jairo Arraes registrarem as trocas no **mesmo banco de dados**.

A recriação na Muse continua existindo e não foi alterada. O site original do Lovable também não foi tocado.

## O que o site faz

- **Login primeiro:** escolha do nome (só os 3) + senha. A sessão fica lembrada no aparelho por 30 dias. Quem lança cada troca é o usuário logado — não há digitação livre de nome.
- **Cadastrar, em 6 passos:** 1 Hospital (13 unidades de Fortaleza-CE e Teresina-PI), 2 Setor (21 setores, com equipamento à direita), 3 Equipamento automático (GEM 3500; GEM 5000 no 2º Andar Torre C (Cardio Ped) do HUC), 4 Data, 5 Modelo N-Novo / R-Renovado, 6 Tipo de cartucho (150, 300 ou 450 amostras). Dá para cadastrar setor novo.
- **Histórico:** filtros por cidade, hospital, setor e data (De/Até); cartões com data, hospital, cidade, selo Novo/Renovado, setor, equipamento, tipo de cartucho e lançador; exclusão com confirmação em duas etapas.
- **Indicadores:** total, por hospital, por equipamento, por tipo de cartucho, trocas por mês em tabela (Mês, Total, Novos, Renovados), tipos de cartucho por mês em tabela (Mês, 150, 300, 450, Total), por usuário, por ponto ativo (última troca, intervalo médio, próxima estimada, aviso "Atrasado") e estimativa de consumo em 30/90 dias.
- **Layout mobile sem rolagem lateral** em nenhuma tela (`overflow-x: clip` em `html`/`body`, `min-width: 0` em todos os campos — inclusive os campos de data, que no iPhone têm largura mínima própria e estouravam a tela).
- **Dados iniciais:** os 356 registros recuperados do vídeo do site antigo já estão em `data/seed.json` (ver "Importação" abaixo). Eles **não têm tipo de cartucho** — ficam como "tipo não informado" e não entram nas seções de tipo de cartucho, que passam a contar só as trocas novas.

## Backend escolhido: Neon Postgres (via Vercel Marketplace) + Vercel Functions

Pesquisa feita em 2026-12-04 (valores dos planos gratuitos mudam — conferir na página de preços antes de decidir):

| Opção | Gratuito (2026) | Por que não foi a escolhida |
|---|---|---|
| **Neon Postgres** (escolhido) | ~1 GB de armazenamento/projeto, 100 CU-hours de computação/mês, sem cartão de crédito, computação pausa após 5 min sem uso | — |
| Vercel KV (Upstash Redis) | ~256 MB, ~30 mil comandos/dia | É chave-valor: guardar a lista inteira numa chave só cria risco de duas pessoas salvarem ao mesmo tempo e uma apagar a troca da outra (leitura-modificação-escrita). |
| Vercel Blob | ~1 GB de objetos | É armazenamento de arquivos, não banco: mesma leitura-modificação-escrita da KV, sem consulta por hospital/data. |
| Vercel Postgres (produto próprio) | — | **Não existe mais.** A Vercel aposentou o produto próprio e migrou os bancos para o Neon (dez/2024); hoje se instala o Neon pelo Marketplace. |

**Por que Neon:** é Postgres de verdade, instalado pelo Marketplace da Vercel com as variáveis de ambiente injetadas automaticamente; escrita concorrente é segura (cada troca é uma linha, sem reescrever a lista inteira); dá para filtrar por hospital/data no SQL; 1 GB e 100 CU-hours/mês sobram para 356 registros e 3 usuários (o banco inteiro tem menos de 1 MB). O único custo prático: depois de ~5 min sem uso, a primeira requisição demora algumas centenas de milissegundos para "acordar" o banco — normal no plano gratuito.

**Como o frontend usa o backend:** o frontend (`public/index.html`) nunca guarda os registros só em `localStorage` — o `localStorage` guarda **apenas o token de sessão**. Todas as trocas vão pela API (`/api/exchanges`, `/api/catalog`, `/api/sectors`), que lê e escreve no Neon. Dois aparelhos diferentes veem os mesmos dados.

**Login (honesto sobre o nível de segurança):** é um login simples para uso interno de 3 pessoas conhecidas, não um sistema de autenticação de nível bancário. As senhas ficam **só nas variáveis de ambiente da Vercel** (`PASSWORD_FABRICIO`, `PASSWORD_YGOR`, `PASSWORD_JAIRO`) — nunca no código, nunca no frontend, nunca no repositório. O servidor compara o hash da senha enviada com o hash da variável de ambiente e devolve um token assinado com HMAC (`SESSION_SECRET`, válido por 30 dias). As senhas iniciais estão em `hidden_files/senhas-iniciais.md` (fora do deploy — ver `.vercelignore`). **Troque as senhas depois do primeiro acesso** (basta trocar os valores das variáveis na Vercel e fazer novo deploy; não é preciso mexer no código).

## Estrutura

```
troca-de-cartucho-site/
├── public/index.html      # App inteiro (login, Cadastrar, Histórico, Indicadores)
├── api/
│   ├── _lib.js            # Banco (Neon), auth por token, catálogo embutido
│   ├── login.js           # POST /api/login
│   ├── catalog.js         # GET  /api/catalog
│   ├── exchanges.js       # GET/POST/DELETE /api/exchanges
│   └── sectors.js         # POST /api/sectors
├── data/
│   ├── catalog.json       # 13 hospitais, 21 setores (fonte do catálogo)
│   └── seed.json          # 356 registros importados do vídeo (Qtd. expandida)
├── scripts/seed.mjs       # Cria as tabelas e importa o seed (idempotente)
├── hidden_files/
│   └── senhas-iniciais.md # Senhas iniciais + SESSION_SECRET (NÃO vai para o deploy)
├── vercel.json
├── package.json
├── .env.example           # Nomes das variáveis (sem valores)
├── .vercelignore          # Impede o deploy de hidden_files/, data/, scripts/
└── README.md
```

## Como publicar na Vercel (passo a passo)

Pré-requisito: conta Vercel `fabriciooliveira-5612` (a conta do usuário; nenhum projeto nela ainda). Nada aqui é pago.

1. **Subir o código para o GitHub** (a Vercel publica a partir de um repositório):
   ```bash
   cd troca-de-cartucho-site
   git init && git add . && git commit -m "Troca de Cartucho — site com link e login"
   # crie um repositório vazio no GitHub (ex.: troca-de-cartucho) e:
   git remote add origin https://github.com/fabriciooliveira-5612/troca-de-cartucho.git
   git push -u origin main
   ```
   Atenção: `hidden_files/` está no `.gitignore` — as senhas **não** vão para o GitHub. Confira com `git status` antes do `push`.
2. **Na Vercel:** Add New → Project → Import do repositório `troca-de-cartucho` → Deploy (não precisa mudar nada: o projeto não tem build, é estático + funções Node).
3. **Criar o banco (Neon Postgres):** no projeto, em **Storage → Create → Neon Postgres** (pelo Marketplace) → Create. A Vercel injeta `DATABASE_URL` sozinha nas variáveis de ambiente. Plano gratuito, sem cartão.
4. **Configurar as senhas e o segredo:** em **Settings → Environment Variables**, crie (valores em `hidden_files/senhas-iniciais.md`):
   - `SESSION_SECRET`
   - `PASSWORD_FABRICIO`
   - `PASSWORD_YGOR`
   - `PASSWORD_JAIRO`
   Depois, faça **Redeploy** para as variáveis valerem.
5. **Importar os 356 registros (uma vez só):**
   ```bash
   npm install
   cp .env.example .env.local   # preencha DATABASE_URL com a URL do Neon (painel Storage)
   npm run seed
   ```
   O script cria as tabelas e importa os 356 registros. É idempotente: rodar de novo não duplica nada. Confira a saída: total no banco deve ser **356** (238 N-Novo, 118 R-Renovado).
6. **Abrir o link** que a Vercel mostrar (algo como `https://troca-de-cartucho.vercel.app`) e entrar com um dos 3 nomes + senha inicial. Teste: o Histórico deve mostrar 356 registros e os Indicadores, total 356.

## O que falta para publicar (checklist)

- [ ] Repositório GitHub criado e código enviado (passo 1) — **não foi feito aqui: não fiz deploy nem criei repositório, por ordem do usuário.**
- [ ] Projeto importado na Vercel e primeiro deploy (passo 2).
- [ ] Banco Neon Postgres criado na Vercel (passo 3) — sem ele, a API responde `503 Banco de dados não configurado` e o login não funciona.
- [ ] Variáveis `SESSION_SECRET`, `PASSWORD_FABRICIO`, `PASSWORD_YGOR`, `PASSWORD_JAIRO` configuradas (passo 4).
- [ ] `npm run seed` executado uma vez (passo 5).
- [ ] Teste com os 3 logins e troca das senhas iniciais.

## Limitações conhecidas

- Os 356 registros importados não têm hora, ID original nem tipo de cartucho (o vídeo não mostrava). Na importação cada um ganhou um ID novo (`ex-0001` … `ex-0356`); 10 pares de registros idênticos no mesmo dia/ponto/modelo/lançador foram importados como 2 registros separados, como no original.
- Registros criados no site antigo depois do vídeo (03/12/2026) não estão no seed.
- Plano Hobby da Vercel é gratuito para uso pessoal/não comercial, com limites de banda e de invocações de funções — folgados para 3 usuários.
- O login é simples (senha por variável de ambiente + token HMAC). Se um dia for preciso trocar senha de uma só pessoa, basta trocar a variável dela na Vercel e redeployar.
