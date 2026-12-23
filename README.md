# Rebase Me

Jogo web para praticar Git direto no navegador, com terminal interativo e grafo de commits atualizado em tempo real.

Acesse: https://rebase-me.josefian2016.workers.dev/

## Como funciona

O jogo é dividido em fases progressivas. Cada fase apresenta um estado inicial de repositório, um objetivo e um terminal para executar os comandos.

1. Escolha uma fase desbloqueada na trilha.
2. Leia a missão e acompanhe o checklist de objetivos dentro da fase.
3. Digite os comandos Git no terminal e observe as mudanças no grafo de commits ao lado.
4. Quando houver conflito de merge ou rebase, resolva o arquivo no painel de conflitos e siga com os comandos para finalizar.
5. Ao cumprir todos os objetivos, a fase é concluída e a próxima é desbloqueada.

O progresso e o idioma escolhido (`PT` / `EN`) ficam salvos no navegador.

## Recursos do terminal

- Histórico de comandos com as setas para cima e para baixo.
- Autocomplete com `Tab` para comandos, branches e arquivos.
- Comandos básicos de apoio: `ls`, `cat`, `echo`, `clear`, `help` e atalho `Ctrl+L`.
- Botões de dicas graduais, `Undo` (desfaz a última alteração no repositório) e `Reset` (reinicia a fase).

## Fases disponíveis

1. Primeiro commit (`git status`, `git add`, `git commit`)
2. Branch e merge (`git switch -c`, `git merge`)
3. Resolução de conflitos (`merge` / `rebase` com conflito)
4. Rebase linear (`git rebase`)
5. Stash e troca rápida (`git stash`, `git stash pop`)
6. Cherry-pick (`git cherry-pick`)
7. Revert seguro (`git revert`)
8. Reset local (`git reset --hard`)
9. Limpeza de branch (`git branch -d`)
10. Fluxo completo de release (rebase, fast-forward merge e remoção da branch)

## Rodando localmente

```bash
npm install
npm run dev
```

Testes e build:

```bash
npm test
npm run build
```
