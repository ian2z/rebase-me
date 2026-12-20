# ARCHITECTURE.md — Rebase Me

## 1. Visão Geral & Princípios
* **Produto:** **Rebase Me** — aplicação web gamificada para praticar Git com cenários reais de produção e progressão por fases (estilo *Little Dot Adventure* / *Candy Crush* aplicado a versionamento).
* **Arquitetura:** **100% Client-Side / Serverless** (SPA estática hospedada na Cloudflare Pages). Sem backend ou containers no MVP.
* **Desacoplamento Estrito:** Todo o motor Git (`src/core/`) deve ser **TypeScript puro, determinístico, imutável e com zero dependência de React ou DOM**.
* **Regra de Idioma (i18n Híbrido):**
  * **Traduzível (`pt-BR` e `en`):** Interface, menus, títulos de fase, descrições dos cenários, dicas graduais e balões de alternativas.
  * **Fixo em inglês (padrão de mercado):** Nomes de branches (`main`, `develop`, `feat/*`, `fix/*`), mensagens de commit (*Conventional Commits*), nomes/conteúdos de arquivos virtuais e saídas (`stdout`/`stderr`) do terminal Git.

---

## 2. Stack Travada
| Camada | Tecnologia | Observações |
| :--- | :--- | :--- |
| Build & Runtime | **React 18+ / TypeScript / Vite** | SPA estática (`npm run build` -> `dist/`) |
| Estilização | **Tailwind CSS** | Tokens customizados com a paleta GitHub Primer Dark |
| Estado Global | **Zustand** | Fase ativa, `repoState`, `undoStack`, histórico de comandos e idioma |
| Animações | **Framer Motion** | Microanimações precisas estilo *React Bits* (física de mola controlada, sem exageros) |
| Ícones | **Lucide React** | Traço fino (1.5px), alinhado ao Swiss Style |
| i18n | **`i18next` + `react-i18next`** | Detecção de idioma + troca instantânea `PT | EN` |
| Terminal | **Componente React customizado** | Facilita autocomplete, highlight, histórico (`↑`/`↓`) e integração com o layout |
| Grafo Git | **SVG customizado em React** | Lanes coloridas, curvas Bézier suaves e badge `HEAD` animado |
| Testes do Core | **Vitest** | Testes unitários obrigatórios para `dag/`, `vfs/`, `shell/` e `validator/` |

---

## 3. Design System: Swiss Style + GitHub Palette + React Bits Motion

### 3.1 Direção Visual (Swiss Style)
* **Grid rígido e visível:** Uso intencional de bordas finas (`1px solid #30363d`), divisões ortogonais limpas, alinhamento rigoroso e respiro (whitespace) funcional. Sem sombras pesadas, gradientes chamativos ou glassmorphism exagerado.
* **Tipografia:**
  * UI e títulos: `Inter` (ou `Plus Jakarta Sans`), com hierarquia forte (títulos em `font-semibold`/`font-bold`, tracking levemente negativo `-0.02em`, labels técnicos em `uppercase tracking-wider text-xs`).
  * Terminal, hashes, branches e código: `JetBrains Mono` (ou `Fira Code`).
* **Bordas:** Cantos levemente arredondados (`rounded-md` / `6px`, padrão GitHub) para cards e botões; `rounded-none` ou divisores `1px` nos painéis principais do workspace.

### 3.2 Paleta de Cores (GitHub Primer Dark)
```css
/* Superfícies e Bordas */
--bg-canvas:        #0d1117; /* Fundo principal */
--bg-surface:       #161b22; /* Cards, header, terminal */
--bg-elevated:      #21262d; /* Hover, inputs, modais */
--border-default:   #30363d; /* Linhas do grid Swiss */
--border-muted:     #21262d;

/* Texto */
--text-primary:     #e6edf3;
--text-secondary:   #8b949e;
--text-muted:       #6e7681;

/* Acentos & Lanes do Grafo */
--gh-blue:          #58a6ff; /* Branch main / foco / links */
--gh-purple:        #a371f7; /* Branch develop */
--gh-green:         #3fb950; /* Branch feat/* / sucesso / vitória */
--gh-green-btn:     #238636; /* Botão primário */
--gh-amber:         #d29922; /* Branch fix/* / hotfix/* / dicas / detached HEAD */
--gh-red:           #f85149; /* Conflitos / erros / reset --hard */
--gh-pink:          #f778ba; /* Lanes extras (branches secundárias) */
```

### 3.3 Diretrizes de Animação (Estilo React Bits — Sutil e Funcional)
* **Princípio:** Animações devem **comunicar mudança de estado**, nunca atrasar o usuário. Duração curta (`180ms–350ms`) com *spring* firme (`stiffness: 380, damping: 30`).
* **Onde aplicar:**
  * **Grafo (`GitGraph`):** Novo commit surge com *scale + opacity* suave; arestas/curvas Bézier se desenham via `pathLength` (`0 -> 1`); badge `HEAD` desliza (`layoutId="head-badge"`) entre commits/branches ao fazer `checkout`/`switch`/`commit`/`rebase`.
  * **Terminal:** Entrada de linhas com *fade + translateY(4px)* rápido; shake sutil horizontal em erro de sintaxe ou conflito.
  * **Mapa de Fases (`LevelMap`):** Hover magnético/elevação limpa nos nós de fase; transição suave ao desbloquear a próxima fase.
  * **Vitória:** Overlay minimalista com *stagger* de texto (estilo *SplitText/BlurText* do React Bits) e destaque discreto em verde `#3fb950` — sem confete excessivo.

---

## 4. Telas e Fluxo de UX

1. **Mapa de Fases (`LevelMap`)**
   * Header fixo estilo Swiss: logo **REBASE ME** (`mono`), contador de progresso (`03 / 10`), seletor `PT | EN`.
   * Trilha/grade numerada de fases conectadas visualmente (estados: `locked`, `unlocked`, `completed`).
   * Fases tutoriais isolam um comando novo; fases seguintes são acumulativas com cenários reais.

2. **Workspace da Fase (`GameWorkspace` — Split-Screen)**
   * **Topbar (`48px`):** Botão voltar ao mapa, `LVL 01` + título da fase, botões compactos de **Dica**, **Undo** e **Reset**.
   * **Painel Esquerdo (~45% desktop):**
     * **Mission Card** no topo (recolhível): descrição do cenário no idioma atual + badges de comandos sugeridos/dicas progressivas.
     * **Abas (quando `level.features.allowFileEditing === true`):** Alterna entre `Terminal` e `Files` (`FileEditor` minimalista para editar arquivos virtuais e provocar/inspecionar alterações).
     * **Terminal Interativo:** Prompt `user@rebase-me:~/repo (main)$`, suporte a histórico (`↑`/`↓`), `clear`, `help` e comandos Git.
   * **Painel Direito (~55% desktop):**
     * **GitGraph (SVG):** Visualização vertical (commit mais recente no topo, estilo *Git Graph* do VS Code), lanes coloridas por branch, hash curto (`c1a2b3`), mensagem do commit, badges de branches e indicador `HEAD` animado.
   * **ConflictResolver (Modal/Drawer Híbrido):**
     * Abre automaticamente quando `repoState.conflicts` não está vazio.
     * Exibe o arquivo em conflito com botões rápidos (**Accept Current / Ours**, **Accept Incoming / Theirs**, **Accept Both**) **e** um `<textarea>` editável com o resultado final.
     * Ao confirmar, grava no `workingTree`, limpa o conflito daquele arquivo e orienta o próximo passo (`git add` + `git commit` ou `git rebase --continue`).
   * **Overlay de Vitória + Balão de Alternativa:**
     * Dispara assim que `evaluateGoal` retorna `passed: true`.
     * Se `alternativeTips` casar com alguma ação usada (ex.: resolveu com `merge` quando `rebase` também era opção), exibe um callout informativo **sem bloquear a conclusão da fase**.

---

## 5. Estrutura de Pastas
```text
rebase-me/
├── src/
│   ├── core/                      # TypeScript puro (ZERO dependência de React/DOM)
│   │   ├── types/
│   │   │   ├── repo.ts            # CommitNode, RepoState, ConflictEntry, StashEntry
│   │   │   └── level.ts           # LevelDefinition, LevelGoal, AlternativeTip
│   │   ├── dag/
│   │   │   ├── engine.ts          # Funções puras para todas as operações Git
│   │   │   ├── layout.ts          # Cálculo de lanes (x, y, cor, arestas) para o SVG
│   │   │   └── helpers.ts         # Hash determinístico, ancestralidade, diff simples
│   │   ├── vfs/
│   │   │   └── mergeFiles.ts      # Three-way merge e detecção de conflitos
│   │   ├── shell/
│   │   │   └── parser.ts          # Parser de comandos -> execução no engine + stdout/stderr
│   │   └── validator/
│   │       └── evaluateGoal.ts    # Valida RepoState contra LevelGoal + alternativeTips
│   ├── data/
│   │   └── levels/                # Fases declarativas em JSON (01-*.json ..)
│   ├── locales/
│   │   ├── pt-BR/                 # ui.json, levels.json
│   │   └── en/                    # ui.json, levels.json
│   ├── storage/
│   │   └── progressStore.ts       # Interface ProgressStore + LocalStorageProgressStore
│   ├── store/
│   │   └── useGameStore.ts        # Zustand: fase ativa, repoState, undoStack, commandLog
│   ├── components/
│   │   ├── LevelMap/
│   │   ├── GameWorkspace/
│   │   ├── Terminal/
│   │   ├── GitGraph/
│   │   ├── ConflictResolver/
│   │   └── FileEditor/
│   ├── i18n.ts
│   └── App.tsx
```

---

## 6. Contratos de Dados (`src/core/types/`)

```ts
export interface CommitNode {
  id: string;
  parents: string[];                // 1 pai comum; 2+ em merge commit
  message: string;                  // sempre em inglês (Conventional Commits)
  tree: Record<string, string>;     // Virtual FS: caminho -> conteúdo
  timestamp: number;
}

export interface ConflictEntry {
  base: string;
  ours: string;
  theirs: string;
}

export interface StashEntry {
  id: string;
  message: string;
  workingTree: Record<string, string>;
  staged: Record<string, string>;
}

export interface RepoState {
  commits: Record<string, CommitNode>;
  branches: Record<string, string>; // branchName -> commitId
  head: { type: 'branch'; ref: string } | { type: 'detached'; commitId: string };
  workingTree: Record<string, string>;
  staged: Record<string, string>;
  conflicts: Record<string, ConflictEntry>;
  stashes: StashEntry[];
  pendingOperation?: {
    type: 'merge' | 'rebase';
    sourceRef: string;
    targetRef?: string;
    remainingCommits?: string[];
  };
}

export interface LevelGoal {
  headOnBranch?: string;
  branches?: Record<
    string,
    {
      mustExist: boolean;
      matchesTree?: Record<string, string>;
      mustContainCommitMessages?: string[];
    }
  >;
  noMergeCommits?: boolean;
  noConflicts?: boolean;
}

export interface LevelDefinition {
  id: string;
  order: number;
  // Fases oficiais usam chaves i18n; futuro Sandbox da comunidade pode usar texto direto
  titleKey?: string;
  title?: string;
  descriptionKey?: string;
  description?: string;
  hintsKeys?: string[];
  alternativeTips?: Array<{
    triggerAction: string;          // ex: "merge" quando rebase também resolveria
    messageKey: string;
  }>;
  features: {
    allowFileEditing: boolean;      // false nos tutoriais, true nas fases de conflito
    allowedCommands?: string[];
  };
  initialState: RepoState;
  goal: LevelGoal;
}
```

---

## 7. Regras do Motor (`src/core/`)

### 7.1 Comandos Suportados no MVP (`src/core/shell/parser.ts`)
* **Shell básico:** `ls`, `cat <file>`, `echo "texto" > <file>`, `clear`, `help`.
* **Git:** `git init`, `git status`, `git add <file|.>`, `git commit -m "msg"`, `git log --oneline`, `git diff`, `git branch [nome]`, `git checkout [-b] <ref>`, `git switch [-c] <ref>`, `git merge <branch>`, `git rebase <branch>`, `git rebase --continue`, `git rebase --abort`, `git reset [--soft|--hard] <ref>`, `git revert <commit>`, `git cherry-pick <commit>`, `git stash [pop]`.

### 7.2 Three-Way Merge & Conflitos (`src/core/vfs/mergeFiles.ts`)
* Compara `base` (ancestral comum mais recente), `ours` (`HEAD`) e `theirs` (branch/commit de entrada) arquivo por arquivo:
  * Apenas um lado mudou em relação a `base` -> aplica automaticamente.
  * Ambos mudaram para o mesmo conteúdo -> aplica sem conflito.
  * Ambos mudaram para conteúdos distintos -> adiciona em `repoState.conflicts[filePath] = { base, ours, theirs }` e pausa a operação em `pendingOperation`.

### 7.3 Algoritmo de Layout do Grafo (`src/core/dag/layout.ts`)
1. Ordena os commits em ordem topológica reversa (mais recente no topo).
2. Atribui `laneIndex` fixo por branch (`main` sempre na lane `0`).
3. Gera arestas `commit -> parent`: mesma lane = linha reta vertical; lanes diferentes = curva Bézier cúbica (`C`).
4. Retorna `{ nodes, edges }` puros para o `GitGraph` renderizar e animar.

### 7.4 Persistência Desacoplada (`src/storage/progressStore.ts`)
```ts
export interface ProgressData {
  completedLevelIds: string[];
  unlockedLevelIds: string[];
  language: 'pt-BR' | 'en';
}

export interface ProgressStore {
  load(): ProgressData;
  save(data: ProgressData): void;
  reset(): void;
}
```
* MVP usa `LocalStorageProgressStore`. A interface garante migração limpa para login/API e Sandbox da comunidade no futuro.

---

## 8. Plano de Implementação para o Agente (Passo a Passo)
1. **Setup:** Inicializar Vite + React + TypeScript + Tailwind (com tokens GitHub Primer Dark e fontes `Inter` + `JetBrains Mono`) + Zustand + Framer Motion + `i18next` + `lucide-react` + Vitest.
2. **Core Puro + Testes:** Implementar `src/core/types/`, `vfs/mergeFiles.ts`, `dag/engine.ts`, `dag/layout.ts`, `shell/parser.ts` e `validator/evaluateGoal.ts`. Escrever testes unitários no Vitest cobrindo commit, branch, merge (fast-forward e 3-way), conflito, rebase e validação de fase.
3. **Componentes Visuais (Swiss + React Bits Motion):** Construir `GitGraph` (SVG animado), `Terminal`, `FileEditor`, `ConflictResolver` (híbrido), `GameWorkspace` (split-screen) e `LevelMap`.
4. **Fases Iniciais & i18n (`pt-BR` / `en`):** Criar 3 fases completas em `src/data/levels/` para validar o fluxo ponta a ponta:
   * `01-first-commit.json` (tutorial básico: `git add` + `git commit`).
   * `02-branch-and-merge.json` (criar `feat/header`, commitar e integrar na `main`).
   * `03-merge-conflict.json` (`allowFileEditing: true`, conflito real com `ConflictResolver` híbrido + `alternativeTip` sugerindo `rebase`).
5. **Verificação Final:** Rodar `npm test` (Vitest) e `npm run build` garantindo zero erros de TypeScript.