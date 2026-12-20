Leia atentamente o arquivo `ARCHITECTURE.md` na raiz do projeto. Ele é a fonte da verdade para a arquitetura, stack, contratos TypeScript, design system (Swiss Style + paleta GitHub Primer Dark + microanimações sutis estilo React Bits) e regras de i18n do **Rebase Me**.

Construa o MVP seguindo estritamente as regras abaixo:

1. **Respeite os limites arquiteturais:**
   - Tudo em `src/core/` deve ser TypeScript puro, imutável e sem nenhuma dependência de React/DOM.
   - Mantenha a regra de i18n híbrido: UI, títulos, descrições, dicas e balões de alternativa traduzidos (`pt-BR` e `en`); branches, mensagens de commit, nomes/conteúdos de arquivos virtuais e saídas do terminal Git sempre em inglês.
   - Use exatamente os contratos em `src/core/types/` e a abstração `ProgressStore` em `src/storage/`.

2. **Execute na ordem das etapas da Seção 8 do `ARCHITECTURE.md`:**
   - **Etapa 1 (Setup):** Inicialize o projeto (Vite + React + TS + Tailwind + Zustand + Framer Motion + i18next + Lucide + Vitest) e configure os tokens de cor GitHub Primer Dark e as fontes `Inter` e `JetBrains Mono`.
   - **Etapa 2 (Core + Testes):** Implemente `types/`, `vfs/mergeFiles.ts`, `dag/engine.ts`, `dag/layout.ts`, `shell/parser.ts` e `validator/evaluateGoal.ts`. Escreva testes unitários no Vitest cobrindo commit, branch, merge (fast-forward e 3-way), conflito, rebase e validação de fase. **Rode `npm test` e só avance para a UI quando todos os testes do core estiverem passando.**
   - **Etapa 3 (UI & Animações):** Implemente `GitGraph` (SVG com lanes coloridas, curvas Bézier e `HEAD` animado via `layoutId`), `Terminal`, `FileEditor`, `ConflictResolver` (híbrido: botões rápidos + textarea editável), `GameWorkspace` (split-screen) e `LevelMap`. Mantenha o visual Swiss Style limpo (bordas `1px solid #30363d`, sem sombras pesadas ou animações exageradas).
   - **Etapa 4 (Fases & i18n):** Crie as 3 fases iniciais (`01-first-commit.json`, `02-branch-and-merge.json`, `03-merge-conflict.json`) com traduções completas em `src/locales/pt-BR/` e `src/locales/en/`.
   - **Etapa 5 (Verificação):** Rode `npm test` e `npm run build` e corrija qualquer erro de TypeScript ou build antes de finalizar.

Antes de escrever código, apresente um breve checklist do que vai criar na Etapa 1 e comece a implementação.