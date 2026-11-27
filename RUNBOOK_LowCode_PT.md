# Desafio LowCode — roteiro (sábado 28/nov, 9:00 → prazo 15:00)

## Sexta à noite: ensaio (40–60 min)

Objetivo: provar que o starter roda no seu PC **antes** do relógio começar.

1. Descompacte `lowcode-starter.zip` numa pasta (ex.: `C:\dev\lowcode-challenge`).
2. Abra o Docker Desktop. Sem Docker, use um Postgres local com o mesmo `DATABASE_URL` do `.env.example`.
3. No terminal, dentro da pasta:
   ```
   copy .env.example .env
   npm install
   docker compose up -d db
   npm run db:migrate -- --name init      (cria prisma/migrations — OBRIGATÓRIO, o Docker usa)
   npm run db:seed
   npm run check                          (typecheck + lint + testes — tem que passar)
   npm run dev                            → http://localhost:3010, login member@demo.test / demo1234
   ```
4. Teste o "um comando": `docker compose down` e depois `docker compose up --build` → abrir localhost:3010 e logar.
5. E2E (opcional): `npx playwright install chromium`, depois `npm run build`, depois `npm run test:e2e`.
6. Se tudo passou: `git init`, depois `git add -A` e `git commit -m "chore: project starter (prepared before the challenge)"`. Crie um repo **novo** no GitHub para o desafio e dê push nesse commit.
   Esse commit separa o que é starter do que foi feito no desafio. O README já tem a seção "Starting point" explicando isso.
7. Abra o Claude Code na pasta, peça "Read CLAUDE.md and implementation.md and summarize the rules" e veja se ele entendeu.

O que **não** consegui testar aqui: as partes que dependem do Prisma (migrate, build e rodar com banco). O download dos binários do Prisma é bloqueado no meu ambiente. Os testes unitários e o lint passam. Por isso o passo 3 é o teste real.

## Sábado: plano de 6h

| Hora | O quê |
|---|---|
| 9:00–9:30 | Colar o PRD em `docs/PRD.md`. Prompt 1 (lacunas) → `docs/ASSUMPTIONS.md` |
| 9:30–10:00 | Prompt 2 (TRD lite) e prompt 3 (specs + implementation.md). **Ler tudo, corrigir à mão** |
| 10:00–12:30 | Prompt 4 por spec: implementar → `npm run check` → reviewer → você revisa → commit |
| 12:30–13:00 | E2E do fluxo principal, `docker compose up --build` num clone limpo |
| 13:00–14:30 | README (preencher), ASSUMPTIONS, export da sessão, vídeo (5 min) |
| 14:30–15:00 | Folga. Enviar antes das 14:45 |

Ordem de corte se apertar: roda com um comando → regras principais → fluxo principal + erros → testes → telas secundárias → visual.

## Prompts (em inglês, porque ficam no transcript)

**1 — Lacunas (não codar)**
> Read CLAUDE.md and docs/PRD.md. Do not write code. List every ambiguity, missing rule, unclear permission and edge case in the PRD. For each, propose an assumption and its impact if wrong. Output it as the table in docs/ASSUMPTIONS.md.

→ Revise, corte o que for exagero, aprove.

**2 — TRD**
> Using docs/PRD.md and the approved docs/ASSUMPTIONS.md, fill docs/TRD.md (roles, permission matrix, data model, business rules with IDs, routes). Keep it small-profile: only what the PRD needs. Flag anything still open.

**3 — Specs e plano**
> Split the TRD into 2–4 stages ordered by what must ship first. Write one spec per flow in docs/specs/stage-N/ using docs/specs/_TEMPLATE.md, with testable acceptance criteria. Then update implementation.md with the stages and the spec checklist. Do not write code yet.

→ Teste deles: "dá para escrever casos de teste a partir da spec sem perguntar nada?" Se não der, a spec não está pronta.

**4 — Implementar uma spec**
> Implement docs/specs/stage-1/<spec>.md following CLAUDE.md. First show a short plan (files to touch, schema changes). Wait for my OK. Then implement, write tests from the acceptance criteria, run npm run check, and run the reviewer agent. Do not commit.

**5 — Revisão final**
> Act as the reviewer agent on the whole repo against the PRD: list any requirement not covered, any data access that skips getCurrentUser(), and any acceptance criterion without a test.

## Vídeo (5 min, em inglês)

1. **30s:** o problema, em uma frase.
2. **2min:** demo do fluxo principal, mais um caso de permissão ou erro.
3. **1min:** arquitetura e 2 decisões ("why server actions", "why permissions as pure functions").
4. **1min:** como usou a IA: spec-driven e `implementation.md`, mais **um exemplo real em que você corrigiu a IA**.
5. **30s:** o que ficou fora e o que faria com mais tempo.

## Anote durante o desafio (vira o README e a call)

- Toda vez que corrigir a IA: o que ela fez de errado e como você percebeu.
- Toda decisão que tomou no lugar do PRD → ASSUMPTIONS.
- O horário de cada etapa → Execution log.
