# WePlay Blacklist

Aplicação de blacklist comunitária para a WePlay, com **consulta pública por ID** e **painel administrativo** para cadastrar, editar e remover registros. O nome e a foto do jogador são puxados automaticamente do perfil público da WePlay no momento do cadastro, com fallback manual quando a API não reconhece o ID.

> Projeto independente. Não afiliado, associado ou endossado pela WePlay.

> **Segurança:** este repositório é público apenas com o código. Nunca faça commit de `.env.local`, `MONGODB_URI`, `ADMIN_PASSWORD`, `AUTH_SECRET` ou tokens. Na Vercel, cadastre esses valores em **Settings → Environment Variables**. A `WEPLAY_AES_KEY` é a chave pública usada pelo próprio site da WePlay, mas também pode ser sobrescrita por variável de ambiente.

---

## O que está incluído

- **Site público** (`/`) com busca por ID, resultado detalhado e lista dos últimos registros.
- **Painel administrativo** (`/admin`) protegido por usuário e senha, com:
  - busca por ID, nickname, motivo ou código do caso;
  - filtros por gravidade e categoria;
  - cadastro em duas etapas: consulta do perfil na WePlay → revisão dos dados → publicação;
  - fallback de preenchimento manual de nome/foto quando a WePlay não retorna o perfil;
  - anexo de até 3 imagens de evidência (JPG, PNG ou WebP, até 1 MB cada), visíveis apenas no painel;
  - alteração de senha pelo próprio painel, com hash scrypt persistido no MongoDB;
  - menu lateral responsivo (desktop e mobile) com acesso a todas as áreas;
  - logs de auditoria de inclusões, alterações e exclusões;
  - botão de detalhes com motivo do banimento, notas internas e imagens de evidência;
  - administradores adicionais com login próprio e permissões por módulo;
  - **SyncWePlay** para atualizar nome/foto de todos os IDs em lotes, com **proxy autenticado**, intervalo configurável e preservação de perfis em caso de ID inválido;
  - edição e remoção de registros;
  - estatísticas (total, alta gravidade, novos em 7 dias).
- **Integração server-side com a WePlay** via AES-128-CBC, com cache de 10 minutos. A chave nunca chega ao navegador.
- **MongoDB** como banco de dados em produção, com índices e validação de duplicidade.
- **Modo demonstração local** automático quando `MONGODB_URI` não está configurada: os dados ficam em `.data/blacklist.json` e quatro registros fictícios são criados para você visualizar o layout.
- Sessão administrativa assinada (HMAC), cookie `httpOnly`, `SameSite=Lax` e expiração de 8 horas.
- Administradores adicionais persistidos em `admin_users`, com senha scrypt, status ativo/inativo e permissões verificadas também nas rotas de API.
- Rate limit básico nas rotas públicas e de login.
- Layout responsivo (desktop e mobile).

---

## Stack

| Camada | Tecnologia |
| --- | --- |
| Framework | Next.js 15 (App Router) + React 19 |
| Banco | MongoDB (driver oficial `mongodb`) |
| Estilo | CSS próprio, sem framework de UI |
| Auth | Usuário + senha + cookie assinado com HMAC-SHA256 |
| Deploy | Vercel (funções Node.js) |

---

## Rodando localmente

Requisitos: **Node.js 20.9+** (recomendado Node 22) e npm.

```bash
npm install
```

O projeto já vem com um `.env.local` de desenvolvimento. Se ele não existir:

```bash
# Windows PowerShell
Copy-Item .env.example .env.local

# macOS/Linux
cp .env.example .env.local
```

Para subir em modo demonstração, deixe `MONGODB_URI` vazio:

```env
MONGODB_URI=
ADMIN_USER=admin
ADMIN_PASSWORD=weplay2026
AUTH_SECRET=uma-string-aleatoria-longa
WEPLAY_AES_KEY=dvrugkq9amu7wj0s
WEPLAY_COUNTRY_CODE=BR
WEPLAY_LANG=pt
```

Inicie o servidor:

```bash
npm run dev
```

Acesse:

- Site: **http://localhost:3000**
- Painel: **http://localhost:3000/admin**
- Usuário local padrão: **`admin`**
- Senha local padrão: **`weplay2026`**

> Troque o usuário, a senha e o `AUTH_SECRET` antes de publicar. O `AUTH_SECRET` pode ser gerado com:
>
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

### Modo demonstração x MongoDB

| `MONGODB_URI` | Comportamento |
| --- | --- |
| vazio, em desenvolvimento | Usa `.data/blacklist.json`, cria 4 registros fictícios e mostra o aviso “Modo demonstração local”. Administradores adicionais, sincronizações e configuração de proxy ficam em `.data/admin-users.json`, `.data/sync-jobs.json` e `.data/sync-settings.json`. |
| preenchida | Usa o MongoDB de verdade; o aviso desaparece e o painel passa a persistir no Atlas/local. |
| vazia, em produção | O site sobe, mas as consultas retornam erro de banco não configurado. **Configure a URI antes do deploy.** |

A pasta `.data/`, o `.env.local`, `node_modules` e `.next` estão no `.gitignore`.

---

## Configurando o MongoDB Atlas

> **Importante:** a “Model API Key” do MongoDB AI (`al-...`) **não é** uma connection string e não conecta ao banco. Para o app, você precisa de uma URI `mongodb+srv://...` criada no Atlas. Se essa chave foi compartilhada em algum lugar público, revogue-a no painel do MongoDB.

1. Crie uma conta e um cluster gratuito no [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Em **Database Access**, crie um usuário de banco com senha forte (ex.: `weplay_app`).
3. Em **Network Access**, libere o IP:
   - para testes locais: seu IP atual;
   - para a Vercel: `0.0.0.0/0` (a Vercel não fornece IP de saída fixo no plano gratuito) ou um Private Endpoint em planos maiores.
4. Clique em **Connect → Drivers** e copie a connection string:

   ```text
   mongodb+srv://weplay_app:SUA_SENHA@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

5. No `.env.local`:

   ```env
   MONGODB_URI=mongodb+srv://weplay_app:SUA_SENHA@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=weplay_blacklist
   ```

6. Reinicie o `npm run dev`. O painel deixará de mostrar o aviso de demonstração.

O app cria automaticamente a coleção `blacklist` e os índices:

- `idKey` (único) — impede duplicidade;
- `createdAt` — ordenação dos últimos casos;
- `severity` — filtros.

---

## Deploy na Vercel

1. Envie o projeto para um repositório no GitHub/GitLab/Bitbucket.
2. Na Vercel, clique em **Add New → Project** e importe o repositório. A Vercel aceita repositórios privados; não é necessário tornar o repositório público para fazer o deploy.
3. A Vercel detecta Next.js automaticamente. Confirme:
   - Framework Preset: **Next.js**
   - Build Command: **`npm run build`**
   - Output Directory: **`.next`** (padrão)
   - Node.js Version: **22.x**
4. Em **Settings → Environment Variables**, cadastre para **Production** e **Preview**:

   | Variável | Valor |
   | --- | --- |
   | `MONGODB_URI` | connection string do Atlas |
   | `MONGODB_DB` | `weplay_blacklist` |
   | `ADMIN_USER` | usuário do painel (ex.: `admin` ou seu apelido) |
   | `ADMIN_PASSWORD` | uma senha forte e diferente da local |
   | `AUTH_SECRET` | string aleatória de 32+ bytes em hex |
   | `WEPLAY_AES_KEY` | `dvrugkq9amu7wj0s` (ou a chave atual da WePlay) |
   | `WEPLAY_COUNTRY_CODE` | `BR` (opcional; ajuste para a região do público) |
   | `WEPLAY_LANG` | `pt` (opcional) |
   | `SYNC_BASE_URL` | opcional; URL usada pelo worker em segundo plano (em produção o padrão é `VERCEL_URL`) |
   | `SYNC_BASE_URL` | opcional; URL pública usada pela auto-chamada do SyncWePlay (em produção o padrão é `VERCEL_URL`) |

5. Faça o deploy.
6. Teste:
   - `https://SEU-DOMINIO.vercel.app/`
   - `https://SEU-DOMINIO.vercel.app/admin`
   - `https://SEU-DOMINIO.vercel.app/api/public/check?id=SEU_ID_DE_TESTE`

### Deploy sem Git (Vercel CLI)

A Vercel não exige repositório Git. O projeto inclui o comando:

```bash
npm run deploy
```

Ele cria uma cópia limpa do projeto (sem `.git`, `.env.local`, `.data` ou `node_modules`), envia pelo Vercel CLI e publica em produção com `--prod`.

Na primeira vez em outra máquina:

```bash
npx vercel login
npx vercel link
npm run deploy
```

Nesta máquina o projeto já está vinculado e o login está em `.vercel-cli`. As variáveis de ambiente ficam no projeto da Vercel; o `.vercelignore` impede o envio de segredos locais.

### Observações de produção

- **Não** suba o `.env.local` para o repositório.
- O MongoDB Atlas precisa aceitar a conexão da Vercel (Network Access).
- As rotas de consulta à WePlay declaram `maxDuration = 30` para acomodar a latência do upstream.
- O modo demonstração grava arquivos; em produção a Vercel é somente leitura. Sempre configure `MONGODB_URI` na Vercel.
- Rate limit e cache são em memória, por instância. Para tráfego alto, troque por Redis/Upstash futuramente.

---

## Como a integração com a WePlay funciona

O painel chama apenas a rota interna:

```text
POST /api/admin/weplay/player
Body: { "id": "123456789", "fresh": false }
```

Essa rota é protegida por sessão, valida o ID e chama `src/lib/weplay.js`, que:

1. criptografa o formulário com **AES-128-CBC**;
2. envia para `https://api-br.weplayapp.com/web_user/get_recharge_info` com os headers públicos da WePlay e o formulário `wdid + country_code + lang` (padrão: `BR`/`pt`);
3. descriptografa a resposta (suporta `result` direto, gzip e deflate em hex);
4. normaliza `nickname` e `head_img_url`;
5. devolve ao painel somente `playerId`, `nickname` e `avatar`.

O navegador nunca vê a chave AES nem a resposta bruta. A consulta é cacheada por 10 minutos, inclusive para “não encontrado”.

### Limitações e erros comuns

- **ID não encontrado (404):** confira o UID no perfil da WePlay. O formato aceito é `[0-9A-Za-z._-]`, de 6 a 32 caracteres; links de perfil e `@` também são aceitos.
- **WePlay recusou a consulta (502):** a API pública pode aplicar proteção antiabuso temporária após muitas consultas seguidas. Aguarde alguns minutos e tente novamente.
- **ID sem perfil de recarga (404/4120020):** a API usada é a do fluxo público de recarga. IDs personalizados ou apelidos podem não ser reconhecidos por ela. Nesse caso, o painel oferece o botão **Preencher manualmente**; confirme o perfil por outra fonte antes de publicar.
- **Timeout/indisponibilidade (502):** a API da WePlay pode ficar instável. Use o fallback manual se precisar cadastrar mesmo assim.
- **Mudança de chave/endpoint:** sobrescreva com `WEPLAY_AES_KEY`, `WEPLAY_API_URL`, `WEPLAY_COUNTRY_CODE` e `WEPLAY_LANG` nas variáveis de ambiente, sem alterar o código.
- O padrão é a região Brasil (`api-br`, `BR`, `pt`). Para IDs de outras regiões, ajuste as três variáveis `WEPLAY_*` correspondentes (a WePlay usa hosts regionais como `api-pk`).
- A API usada é a mesma do fluxo público de recarga da WePlay e pode mudar sem aviso. O projeto mantém a integração isolada em `src/lib/weplay.js` para facilitar manutenção.

---

## Segurança e privacidade

- O **administrador geral** é definido por `ADMIN_USER`/`ADMIN_PASSWORD` e sempre tem todas as permissões.
- Administradores adicionais têm login próprio, senha scrypt em `admin_users`, status ativo/inativo e permissões por módulo.
- Cada rota administrativa valida a permissão necessária além da sessão; esconder um botão na interface não é a única proteção.
- A senha do administrador geral fica em `admin_settings`; a de um administrador adicional fica no próprio documento de `admin_users`.
- Ao alterar a senha, a sessão atual é encerrada e é necessário entrar novamente.
- Cookie de sessão assinado com HMAC-SHA256, `httpOnly`, `SameSite=Lax` e `Secure` em produção.
- Rotas administrativas exigem sessão; o layout `/admin` redireciona para o login.
- A consulta pública expõe apenas: nickname, avatar, ID, categoria, gravidade, motivo e data. **Notas internas e imagens de evidência nunca são retornados ao público.**
- A senha do proxy do SyncWePlay é armazenada com **AES-256-GCM** (chave derivada de `AUTH_SECRET`) e nunca é devolvida pela API; a interface mostra apenas se existe uma senha salva.
- As imagens ficam na coleção `evidence_images` e só são servidas por rota autenticada; o tipo é validado pelos bytes do arquivo, não apenas pela extensão.
- Rate limit: 60 consultas/min por IP no site, 40/min no lookup da WePlay, 30 uploads/min, 8 tentativas de login a cada 10 minutos.
- Recomenda-se preencher o motivo sem dados pessoais sensíveis e manter as evidências apenas no campo interno.
- O projeto não remove automaticamente registros; a moderação deve revisar e excluir casos indevidos.
- **Esqueceu a senha alterada?** Apague o documento `{ _id: "admin" }` da coleção `admin_settings` no MongoDB. O login volta a aceitar o valor de `ADMIN_PASSWORD`. No modo demonstração, apague `.data/admin-settings.json`.

### Logs de auditoria

O item **Logs** do menu lateral registra:

- ID incluído na blacklist;
- ID alterado (com os campos modificados);
- ID removido.

Cada log guarda o jogador, o código do caso, o administrador responsável, a data/hora e os campos alterados. Os registros ficam na coleção `audit_logs` (ou em `.data/audit-logs.json` no modo demonstração) e só podem ser vistos por quem tem a permissão **Ver logs**.

### Administradores e permissões

O administrador geral acessa **Administradores** no menu lateral e pode:

- criar um login para cada moderador;
- definir nome, senha inicial, status ativo/inativo e permissões;
- editar permissões, redefinir a senha e remover o acesso;
- manter o acesso do administrador geral protegido (não pode ser editado/removido pelo painel).

Permissões disponíveis:

| Permissão | Permite |
| --- | --- |
| Ver blacklist | Consultar registros, detalhes e estatísticas |
| Adicionar IDs | Cadastrar novos registros e enviar evidências |
| Editar registros | Alterar motivo, categoria, gravidade, notas e imagens |
| Excluir registros | Remover registros |
| Ver logs | Acessar a auditoria |
| Ver SyncWePlay | Acompanhar sincronizações |
| Executar SyncWePlay | Iniciar/cancelar sincronizações |

Permissões de ação na blacklist incluem automaticamente **Ver blacklist**. Permissão de execução do SyncWePlay inclui **Ver SyncWePlay**.

### SyncWePlay

O módulo **SyncWePlay** percorre todos os registros da blacklist e consulta novamente o perfil público de cada ID:

- todas as consultas à WePlay passam pelo **proxy configurado**, com autenticação usuário/senha;
- atualiza **nickname** e **avatar** quando a WePlay retorna um perfil;
- mantém o nome/foto atuais quando o ID é inválido, não encontrado ou a consulta falha;
- usa o parâmetro **Intervalo entre chamadas (ms)**, de 0 a 15000 ms, para reduzir o risco de bloqueio por abuso de IP;
- processa em lotes no **servidor** para caber no limite de execução da Vercel e mostra o progresso em tempo real;
- permite cancelar uma sincronização em andamento;
- guarda o último resultado em `sync_jobs` (ou `.data/sync-jobs.json` no modo demonstração), com contadores de atualizados, sem mudança, ignorados e falhas.

#### Configuração do proxy

No botão **Configurar proxy** do módulo, informe:

- IP/host e porta do proxy;
- usuário e senha do proxy;
- o **IP original deste ambiente** exibido na tela deve ser autorizado no painel do provedor de proxy.

A senha do proxy é criptografada com **AES-256-GCM** usando uma chave derivada de `AUTH_SECRET`; depois de salva, ela nunca é devolvida ao navegador. O botão **Testar proxy** confirma o IP de saída usando o proxy salvo.

No ambiente local, o IP mostrado é o da sua internet; na Vercel, é o IP de saída da função e pode mudar. Se o provedor exigir IP fixo, use um plano com egress dedicado ou um proxy que aceite autenticação sem whitelist.

O primeiro lote é iniciado pelo botão **Iniciar sincronização** e o servidor encadeia automaticamente os próximos lotes por uma rota interna autenticada por HMAC. **A página pode ser fechada:** a sincronização continua em segundo plano. Ao reabrir o painel, ele apenas consulta o andamento; não precisa manter a aba aberta. Se uma cadeia for interrompida por uma falha de infraestrutura, o botão **Retomar** aparece quando o job fica sem progresso por mais de 60 segundos.

A auto-chamada usa `VERCEL_URL` automaticamente. Em ambiente local, ou se necessário usar um domínio específico, defina `SYNC_BASE_URL` (ex.: `http://localhost:3000`) nas variáveis de ambiente.

---

## Estrutura do projeto

```text
src/
├─ app/
│  ├─ page.js                      # site público
│  ├─ admin/
│  │  ├─ login/page.js             # login do painel
│  │  └─ (painel)/
│  │     ├─ layout.js              # proteção de sessão
│  │     └─ page.js                # dashboard
│  ├─ api/
│  │  ├─ public/check/route.js     # consulta pública
│  │  ├─ public/recent/route.js    # últimos registros
│  │  └─ admin/...                 # login, entries, usuários, logs, SyncWePlay
│  └─ globals.css
├─ components/
│  ├─ PublicHome.jsx
│  ├─ Avatar.jsx
│  ├─ Brand.jsx
│  ├─ icons.jsx
│  └─ admin/
│     ├─ AdminDashboard.jsx
│     ├─ AdminUsersPanel.jsx
│     ├─ SyncWePlayPanel.jsx
│     ├─ SyncProxyDialog.jsx
│     ├─ EntryDetailsDialog.jsx
│     ├─ EntryDrawer.jsx
│     ├─ ConfirmDialog.jsx
│     └─ LoginForm.jsx
└─ lib/
   ├─ weplay.js                    # AES + consulta do perfil
   ├─ store.js                     # repositório Mongo/demo
   ├─ mongo.js                     # conexão e índices
   ├─ auth.js                      # credenciais e sessão
   ├─ admin-auth.js                # login/contexto do admin geral e adicionais
   ├─ admin-users.js               # contas de administradores
   ├─ permissions.js               # catálogo e checagem de permissões
   ├─ admin-settings.js            # hash scrypt da senha do admin geral
   ├─ audit-store.js               # logs de auditoria
   ├─ sync-store.js                # jobs do SyncWePlay
   ├─ sync-service.js              # processamento em lotes
   ├─ sync-settings.js             # configuração criptografada do proxy
   ├─ proxy-client.js              # teste de proxy e IP de saída
   ├─ secret-box.js                # AES-256-GCM para senha do proxy
   ├─ sync-worker.js               # auto-chamada autenticada do worker
   ├─ evidence-store.js            # imagens de evidência
   ├─ evidence-constants.js
   ├─ image-prep.js                # compressão no navegador
   ├─ validation.js
   ├─ rate-limit.js
   └─ constants.js
scripts/
└─ deploy.mjs                     # npm run deploy (Vercel CLI)
```

---

## Rotas de API

| Método | Rota | Acesso | Função |
| --- | --- | --- | --- |
| `GET` | `/api/public/check?id=` | público | Consulta um ID na blacklist |
| `GET` | `/api/public/recent` | público | Últimos registros + estatísticas |
| `POST` | `/api/admin/login` | público | Valida usuário/senha e cria a sessão |
| `POST` | `/api/admin/logout` | sessão | Encerra a sessão |
| `GET` | `/api/admin/session` | público | Informa se há sessão válida |
| `GET` | `/api/admin/entries` | sessão | Lista/busca registros e estatísticas |
| `POST` | `/api/admin/entries` | sessão | Consulta a WePlay e cria o registro |
| `PATCH` | `/api/admin/entries/:id` | sessão | Edita motivo/categoria/gravidade/imagens/notas |
| `DELETE` | `/api/admin/entries/:id` | sessão | Remove o registro e suas evidências |
| `POST` | `/api/admin/evidence` | sessão | Envia até 3 imagens de evidência |
| `GET` | `/api/admin/evidence/:id` | sessão | Serve uma imagem para o painel |
| `DELETE` | `/api/admin/evidence/:id` | sessão | Remove uma imagem |
| `POST` | `/api/admin/password` | sessão | Altera a senha do usuário logado |
| `GET` | `/api/admin/logs` | permissão `logs.view` | Lista o histórico de auditoria |
| `GET` | `/api/admin/users` | administrador geral | Lista administradores |
| `POST` | `/api/admin/users` | administrador geral | Cria um administrador |
| `PATCH` | `/api/admin/users/:username` | administrador geral | Edita permissões, nome, senha e status |
| `DELETE` | `/api/admin/users/:username` | administrador geral | Remove um administrador |
| `GET` | `/api/admin/sync` | permissão `sync.view` | Consulta o último job do SyncWePlay |
| `POST` | `/api/admin/sync` | permissão `sync.run` | Inicia uma sincronização |
| `GET` | `/api/admin/sync/settings` | permissão `sync.view` | Consulta a configuração do proxy (senha mascarada) |
| `PATCH` | `/api/admin/sync/settings` | permissão `sync.run` | Salva IP, porta, usuário e senha do proxy |
| `GET` | `/api/admin/sync/egress-ip` | permissão `sync.view` | Descobre o IP original do ambiente |
| `POST` | `/api/admin/sync/test-proxy` | permissão `sync.run` | Testa o proxy salvo e devolve o IP de saída |
| `POST` | `/api/admin/sync/:id/step` | permissão `sync.run` | Processa o próximo lote manualmente |
| `POST` | `/api/admin/sync/:id/resume` | permissão `sync.run` | Retoma uma cadeia parada |
| `POST` | `/api/admin/sync/:id/cancel` | permissão `sync.run` | Cancela a sincronização |
| `POST` | `/api/internal/sync/:id/run` | token interno HMAC | Worker que processa os lotes em segundo plano |
| `POST` | `/api/admin/weplay/player` | sessão | Consulta nome/foto na WePlay |

---

## Modelo de dados

```js
{
  caseCode: "WP-AB12CD",     // código público do caso
  playerId: "123456789",      // ID original
  idKey: "123456789",         // minúsculo, único
  nickname: "Jogador",
  avatar: "https://...",
  reason: "Descrição pública do ocorrido",
  category: "theft",          // theft | scam | abuse | toxic | other
  severity: "critical",       // low | medium | high | critical
  evidenceImages: [           // interno; dados ficam em evidence_images
    { id: "uuid", filename: "print.png", mimeType: "image/png", size: 123456 }
  ],
  notes: "Contexto interno",  // interno
  createdAt: ISODate,
  updatedAt: ISODate
}
```

---

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor local em `http://localhost:3000` |
| `npm run build` | Build de produção |
| `npm start` | Sobe o build de produção |
| `npm run deploy` | Publica em produção na Vercel sem usar Git |

---

## Checklist antes de publicar

- [ ] `MONGODB_URI` configurada na Vercel e no Atlas.
- [ ] `ADMIN_USER` definido.
- [ ] `ADMIN_PASSWORD` forte e exclusiva.
- [ ] `AUTH_SECRET` gerado aleatoriamente.
- [ ] Network Access do Atlas liberado para a Vercel.
- [ ] Testar login, cadastro, consulta e exclusão em produção.
- [ ] Revisar os registros de demonstração (eles não existem no MongoDB novo).
- [ ] Configurar um backup/export do Atlas, se necessário.
- [ ] Revogar a Model API Key do MongoDB AI que foi compartilhada, se aplicável.

---

## Aviso

A blacklist é uma ferramenta comunitária. Um registro não substitui denúncia oficial, análise de evidências ou decisão da WePlay. Use com responsabilidade e mantenha os dados estritamente necessários para a moderação.
