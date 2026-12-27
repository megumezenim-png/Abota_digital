# Segurança — ABOTA Digital

Documento de referência das medidas de segurança implementadas na aplicação (backend Node.js/Express + MySQL, frontend React/Vite).

## Índice

1. [Autenticação](#1-autenticação)
2. [Criptografia de dados](#2-criptografia-de-dados)
3. [Autorização e permissões](#3-autorização-e-permissões)
4. [Segurança de rede](#4-segurança-de-rede)
5. [Auditoria](#5-auditoria)
6. [Configuração (.env)](#6-configuração-env)
7. [Guia de ativação](#7-guia-de-ativação)
8. [Checklist de produção](#8-checklist-de-produção)

---

## 1. Autenticação

### Palavras-passe

- Hash com **bcrypt** (custo **12**).
- Validação de robustez: mínimo 8 caracteres, letras, número e caracter especial.
- Mensagens de login genéricas (não revelam se o utilizador existe).

### Tokens (JWT)

- **Access token**: curto — **15 min** (variável `ACCESS_TOKEN_EXPIRES_IN`).
- **Refresh token**: **7 dias** (variável `REFRESH_TOKEN_DAYS`), guardado com hash (SHA-256) na tabela `refresh_tokens`.
- **Rotação de sessão**: cada `refresh` revoga o token anterior e emite um novo.
- **Revogação**:
  - `POST /api/auth/logout` — revoga a sessão atual.
  - `POST /api/auth/logout-all` — revoga todas as sessões do utilizador.
- Frontend renova o token automaticamente ao receber `401` (interceptor no `api/client.js`).

### Autenticação de dois fatores (2FA)

- Algoritmo **TOTP (RFC 6238)** — implementado sem dependências externas (`src/utils/totp.js`).
- Fluxo de login em dois passos: palavra-passe → código de 6 dígitos da app autenticadora.
- Endpoints:
  - `POST /api/auth/2fa/setup` — gera o segredo + URL `otpauth://`.
  - `POST /api/auth/2fa/enable` — ativa após validar um código.
  - `POST /api/auth/2fa/disable` — desativa.
  - `POST /api/auth/2fa/login` — segundo passo do login.
- Colunas na tabela `users`: `two_factor_secret`, `two_factor_enabled`.

### Proteção contra força bruta

- **Bloqueio de conta**: 5 tentativas falhadas → bloqueio de 15 minutos.
- **Rate limit persistente** (tabela `rate_limits`): 10 pedidos / 15 min por IP no login/registo.
- Colunas: `failed_login_attempts`, `locked_until`.

---

## 2. Criptografia de dados

- **AES-256-GCM** para dados sensíveis em repouso (`src/utils/crypto.js`).
- Campos encriptados: **telefone** (`phone`) e **email** (`email`).
- **email_hash** (SHA-256) para pesquisa determinística de email encriptado.
- Prefixo `enc:v1:` identifica valores encriptados (compatível com dados legados em texto simples).
- Chave: `ENCRYPTION_KEY` — **guarde em segurança**. Perder a chave torna os dados ilegíveis.

---

## 3. Autorização e permissões

Papéis:

- **Global**: `admin` (administrador da plataforma) e `member`.
- **Grupo**: `admin` e `participant`.

Permissões granulares (`src/utils/permissions.js`):

| Permissão | Descrição |
|-----------|-----------|
| `group:view` | Ver dados do grupo |
| `group:manage` | Editar grupo / alterar estado |
| `members:manage` | Adicionar / editar / remover membros |
| `cycles:manage` | Encerrar ciclos |
| `payments:record` | Registar pagamentos |
| `beneficiaries:manage` | Definir / confirmar beneficiários |
| `export` | Exportar dados |

Mapeamento de papéis → permissões:

- `admin` global ou `admin` de grupo: **todas**.
- `participant` de grupo: apenas `group:view`.

A função `hasGroupPermission(user, groupId, permission)` é usada nos controladores (`member`, `cycle`, `group`, `payment`).

---

## 4. Segurança de rede

- **CORS restrito** às origens em `CORS_ORIGINS`.
- **Headers de segurança**:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `X-XSS-Protection: 1; mode=block`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy`
  - `Content-Security-Policy`
  - `Strict-Transport-Security` (apenas em produção/HTTPS)
- **HTTPS opcional**: ativa se `SSL_KEY_PATH` e `SSL_CERT_PATH` estiverem definidos.
- **Limites de corpo**: 1 MB (JSON e urlencoded).
- **`x-powered-by` oculto**.

---

## 5. Auditoria

Eventos registados na tabela `audit_logs` (`src/utils/audit.js`):

- `register`, `login`, `login_failed`, `login_2fa_failed`, `account_locked`
- `add_member`, `update_member`, `remove_member`
- `subscribe_plan`, `cancel_subscription`

---

## 6. Configuração (.env)

| Variável | Descrição |
|----------|-----------|
| `PORT` | Porta do servidor (4000) |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | Ligações MySQL |
| `JWT_SECRET` | Segredo JWT (use um valor forte) |
| `ACCESS_TOKEN_EXPIRES_IN` | Duração do access token (ex.: `15m`) |
| `REFRESH_TOKEN_DAYS` | Dias de validade do refresh token (ex.: `7`) |
| `ENCRYPTION_KEY` | Chave AES-256-GCM (dados sensíveis) |
| `CORS_ORIGINS` | Origens permitidas, separadas por vírgula |
| `SSL_KEY_PATH` / `SSL_CERT_PATH` | Caminhos dos certificados (HTTPS) |
| `CINETPAY_API_KEY` / `CINETPAY_SITE_ID` / `CINETPAY_COUNTRY` | CinetPay |
| `BACKEND_URL` / `FRONTEND_URL` | URLs de retorno de pagamentos |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Stripe |

Gerar valores fortes:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 7. Guia de ativação

### Ativar 2FA

1. Inicie sessão e abra **Perfil**.
2. Clique em **Configurar 2FA**.
3. Adicione o segredo na sua app autenticadora (Google Authenticator, Authy, etc.).
4. Introduza o código de 6 dígitos e clique em **Ativar**.

### Ativar HTTPS

1. Obtenha um certificado (ex.: Let's Encrypt).
2. Defina no `.env`:
   - `SSL_KEY_PATH=/caminho/para/privkey.pem`
   - `SSL_CERT_PATH=/caminho/para/fullchain.pem`
3. Reinicie o servidor.

### Restringir CORS

Defina `CORS_ORIGINS=https://teu-dominio.com` (vários: separados por vírgula).

---

## 8. Checklist de produção

- [ ] Gerar `JWT_SECRET` e `ENCRYPTION_KEY` fortes e únicos.
- [ ] Guardar `.env` em local seguro (fora do repositório).
- [ ] Configurar HTTPS (`SSL_KEY_PATH` / `SSL_CERT_PATH`).
- [ ] Restringir `CORS_ORIGINS` ao domínio de produção.
- [ ] Configurar o webhook do CinetPay/Stripe com HTTPS.
- [ ] Ativar 2FA nas contas de administrador.
- [ ] Fazer backup da `ENCRYPTION_KEY` (sem ela os dados ficam ilegíveis).
- [ ] Para múltiplas instâncias, considerar Redis no rate limiter (atualmente persistente na BD).