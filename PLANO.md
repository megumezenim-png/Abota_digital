# Plano de conclusão do ABOTA Digital

> Documento de trabalho. Estado atual: **base funcional** (frontend + backend + BD) sem dados fictícios e com rotas centralizadas.

## 1. Estado atual (o que já existe)

**Arquitetura**
- Backend: Node.js + Express + MySQL (driver `mysql2`), autenticação JWT + bcrypt.
- Frontend: React + Vite + Tailwind CSS + React Router + Axios.
- Base de dados: MySQL, esquema em `backend/database/schema.sql`.
- Rotas da API centralizadas em `shared/api-routes.json` (fonte única partilhada pelos dois lados).
- Rotas de navegação centralizadas em `frontend/src/constants/routes.js`.

**Funcionalidades já implementadas**
- Registo e login de utilizadores (sem dados de demonstração).
- Criação e configuração de grupos (gera automaticamente ciclo + meses).
- Gestão de membros (adicionar, editar, desativar).
- Calendário de beneficiários por mês.
- Registo de pagamentos com estados (pago, pendente, parcial, não registado).
- Confirmação de recebimento de beneficiários.
- Encerramento/arquivamento de ciclos.
- Dashboard com resumo (participantes, arrecadado, pendentes, progresso).
- Registo de auditoria (`audit_logs`).

## 2. Princípios que devem manter-se

1. **Rotas nunca "hardcoded"** — sempre via `shared/api-routes.json` (API) e `constants/routes.js` (navegação).
2. **Sem dados fictícios no código** — dados apenas criados pelo utilizador real.
3. **Permissões verificadas no backend** — nunca confiar apenas no frontend.
4. **Auditoria de alterações financeiras** — histórico imutável.
5. **Dados antigos preservados** — nunca apagar; apenas desativar/arquivar.

## 3. Fases de desenvolvimento

### Fase 1 — Completar o MVP utilizável
- [x] Seletor de grupo (contexto `GroupContext` + barra superior).
- [x] Atribuição/confirmação de beneficiários diretamente no Calendário.
- [x] Fecho de ciclo com validação de pendências (com opção de forçar).
- [x] Pesquisa de membros (nome, utilizador ou nº).
- [x] Estados de carregamento, vazio e erro uniformes (componentes de UI).
- [x] Design system azul/branco + logótipo aplicados a todo o app.
- [x] Rotas centralizadas em `shared/api-routes.json`.
- [x] Remoção dos dados fictícios + registo de utilizador.
- [ ] Confirmação de conta por email e recuperação de palavra-passe (requer serviço de email).
- [ ] Convite de membros por link/email (requer serviço de email).
- [ ] Validação de dados no backend via schemas dedicados.
- [ ] Paginação nas listas (membros, pagamentos, ciclos).

### Fase 2 — Regras de negócio e casos especiais
- [x] Atrasos e pendências: resumo de membros em atraso no dashboard.
- [x] Saída de membros: cálculo de acerto (contribuído vs recebido) + motivo de saída.
- [x] Sorteio/ordem automática com confirmação do grupo.
- [x] Campos de saída (`exit_date`, `exit_reason`) e aceitação de regras (`rules_accepted_at`) no esquema.
- [ ] Substituição/rotação direta de beneficiários (troca de posições entre meses).
- [ ] Registo formal das regras acordadas (UI de aceitação explícita).
- [ ] Validação de compatibilidade participantes × meses × beneficiários antes de iniciar.

### Fase 3 — Segurança, privacidade e conformidade
- [x] Rate limiting (em memória) e headers de segurança (middleware).
- [x] Auditoria de alterações financeiras (`audit_logs`).
- [x] Minimização de dados pessoais nos perfis.
- [ ] Token de refresh + logout global (sessões revogáveis).
- [ ] 2FA para administradores (requer serviço de OTP/email).
- [ ] Permissões granulares por ação (hoje: admin vs participante).
- [ ] Auditoria imutável (hash/assinatura dos registos).
- [ ] Backups automáticos e plano de recuperação (infraestrutura).
- [ ] Encriptação em trânsito via HTTPS (infraestrutura).
- [ ] **Validação legal antes de qualquer movimentação/custódia de dinheiro real (obrigatório).**

### Fase 4 — Experiência e funcionalidades complementares
- [x] Exportação CSV/Excel dos membros (com acerto).
- [x] PWA instalável (manifest + service worker).
- [ ] Notificações (email/push) — requer serviço externo.
- [ ] Estatísticas e relatórios avançados.
- [ ] Multi-idioma (PT + FR).
- [ ] Testes automatizados (unitários, integração, e2e).
- [ ] CI/CD e deployment (Docker, staging e produção).

## 4. Critérios de aceitação (por fase)

- **Fase 1**: um utilizador real consegue registar-se, criar um grupo, adicionar membros, registar pagamentos e fechar um ciclo sem intervenção manual na BD.
- **Fase 2**: os casos de atraso, saída e substituição de beneficiário são tratados sem corromper o histórico nem os valores.
- **Fase 3**: auditoria completa, permissões corretas e parecer legal obtido antes de qualquer uso com dinheiro real.
- **Fase 4**: app utilizável em telemóvel, com exportação e notificações, coberta por testes.

## 5. Riscos e dependências

| Risco | Impacto | Mitigação |
|-------|---------|-----------|
| Uso com dinheiro real antes da validação legal | Alto | Bloquear/avisar claramente; parecer legal na Fase 3 |
| Regras do grupo ambíguas (atrasos, saídas) | Médio | Definir e registar regras antes do arranque (Fase 2) |
| Divergência entre rotas backend/frontend | Baixo | `shared/api-routes.json` como fonte única |
| Falta de testes | Médio | Introduzir testes na Fase 4 (idealmente antes) |

## 6. Ordem de execução recomendada

1. **Fase 1** (MVP completo) → é a prioridade imediata.
2. **Fase 2** (regras de negócio) → essencial antes de qualquer utilização real.
3. **Fase 3** (segurança/conformidade) → obrigatória antes de dinheiro real.
4. **Fase 4** (experiência/escala) → melhoria contínua.
