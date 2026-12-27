# ABOTA Digital

Aplicação para organizar e acompanhar **grupos de abota** (contribuições coletivas rotativas).
Centraliza participantes, contribuições mensais, pagamentos, ordem dos beneficiários e histórico dos ciclos.

> ⚠️ Este protótipo serve para **gestão e acompanhamento**. Qualquer uso para movimentar ou custodiar dinheiro real exige validação legal e mecanismos de segurança adequados.

## Estrutura do projeto

```
abota-digital/
├── shared/
│   └── api-routes.json      # Fonte única de verdade das rotas da API
├── backend/                 # API Node.js + Express + MySQL
│   ├── database/schema.sql  # Esquema da base de dados (executar no MySQL Workbench)
│   ├── src/
│   │   ├── config/          # Ligação à BD (pool mysql2)
│   │   ├── constants/       # Rotas (importa o JSON partilhado)
│   │   ├── controllers/     # Lógica de negócio
│   │   ├── middleware/      # Autenticação JWT e tratamento de erros
│   │   ├── routes/          # Rotas da API (usam as constantes)
│   │   └── utils/           # Helpers e permissões
│   ├── server.js
│   └── .env.example
└── frontend/                # React + Vite + Tailwind CSS
    └── src/
        ├── api/             # Cliente Axios
        ├── components/      # Layout e proteção de rotas
        ├── constants/       # endpoints (JSON partilhado) e rotas de navegação
        ├── context/         # Contexto de autenticação
        ├── hooks/           # Hooks auxiliares
        └── pages/           # Início, Membros, Calendário, Pagamentos, Perfil, Admin
```

## Como as rotas estão organizadas (importante)

Todas as rotas da API estão definidas **num único ficheiro**: `shared/api-routes.json`.
- O **backend** importa esse JSON em `backend/src/constants/routes.js`.
- O **frontend** importa o mesmo JSON em `frontend/src/constants/endpoints.js`.

> Para alterar um caminho da API, edita **apenas** `shared/api-routes.json` — a mudança propaga-se automaticamente aos dois lados, sem quebrar a aplicação.

As rotas de navegação (páginas) estão centralizadas em `frontend/src/constants/routes.js`.

## Pré-requisitos

- **Node.js** (v18 ou superior)
- **MySQL** (instância local, gerida via MySQL Workbench)
- npm

## 1. Base de dados (MySQL Workbench)

1. Abre o **MySQL Workbench** e liga-te à instância MySQL.
2. Abre e executa `backend/database/schema.sql` (cria a BD `abota_digital` e as tabelas).

## 2. Backend

```bash
cd backend
npm install
Copy-Item .env.example .env   # Windows PowerShell
# Edita o .env com as credenciais do teu MySQL (DB_USER, DB_PASSWORD)
npm run dev
```

A API fica disponível em `http://localhost:4000`.

## 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

A aplicação fica disponível em `http://localhost:5173` (o proxy reencaminha `/api` para o backend).

## Primeiro acesso (sem dados fictícios)

O projeto **não contém dados de demonstração**. Para começar:

1. Na aplicação, clica em **"Não tem conta? Registar"** e cria a tua conta.
2. Vai a **Administração → Criar novo grupo** para criar a primeira abota (ficas automaticamente como administrador do grupo).
3. Adiciona participantes em **Membros** e gere pagamentos/beneficiários nas respetivas páginas.

## Endpoints principais da API

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/auth/register` | Registar utilizador |
| POST | `/api/auth/login` | Iniciar sessão |
| GET  | `/api/auth/me` | Dados do utilizador |
| GET  | `/api/groups` | Grupos do utilizador |
| POST | `/api/groups` | Criar grupo (gera ciclo + meses) |
| GET  | `/api/groups/:id/overview` | Resumo do dashboard |
| GET  | `/api/groups/:groupId/members` | Membros do grupo |
| POST | `/api/groups/:groupId/members` | Adicionar membro |
| GET  | `/api/groups/:groupId/cycles` | Ciclos do grupo |
| GET  | `/api/cycles/:id` | Detalhe do ciclo + meses |
| PATCH | `/api/cycles/:id/status` | Encerrar/arquivar ciclo |
| GET  | `/api/months/:cycleMonthId/payments` | Pagamentos de um mês |
| POST | `/api/payments` | Registar pagamento |
| GET  | `/api/months/:cycleMonthId/beneficiaries` | Beneficiários de um mês |
| POST | `/api/months/:cycleMonthId/beneficiaries` | Definir beneficiários |
| PATCH | `/api/beneficiaries/:id/confirm` | Confirmar recebimento |

## Tecnologias

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios
- **Backend:** Node.js, Express, MySQL (mysql2), JWT, bcryptjs
- **Base de dados:** MySQL

## Plano de conclusão

Ver **`PLANO.md`** para o roteiro detalhado das próximas fases de desenvolvimento.
