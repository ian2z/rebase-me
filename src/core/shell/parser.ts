import type { RepoState } from '../types';
import {
  gitAdd,
  gitBranch,
  gitCheckout,
  gitCherryPick,
  gitCommit,
  gitDiff,
  gitInit,
  gitLog,
  gitMerge,
  gitMergeAbort,
  gitMergeContinue,
  gitRebase,
  gitRebaseAbort,
  gitRebaseContinue,
  gitReset,
  gitRevert,
  gitStatus,
  gitStashList,
  gitStashPop,
  gitStashPush,
  gitSwitch,
  updateWorkingFile,
} from '../dag/engine';

export interface CommandResult {
  state: RepoState;
  stdout: string;
  stderr: string;
  isError: boolean;
  mutated: boolean;
  clearScreen?: boolean;
  actionTag?: string;
}

const HELP_TEXT = [
  'Available commands:',
  '  Shell:',
  '    ls                        List files in working directory',
  '    cat <file>                Display file contents',
  '    echo "text" > <file>      Write text to file',
  '    clear                     Clear terminal output',
  '    help                      Show this help message',
  '  Git:',
  '    git init                  Reinitialize repository',
  '    git status                Show working tree status',
  '    git add <file|.>          Stage file changes',
  '    git commit -m "msg"       Record changes to the repository',
  '    git log --oneline         Show commit history',
  '    git diff                  Show unstaged changes',
  '    git branch [name|-d name] List, create, or delete branches',
  '    git checkout [-b] <ref>   Switch branches or restore HEAD',
  '    git switch [-c] <ref>     Switch branches',
  '    git merge <branch>        Join development histories',
  '    git merge --continue      Finish merge after resolving conflicts',
  '    git merge --abort         Abort current merge',
  '    git rebase <branch>       Reapply commits on top of another base',
  '    git rebase --continue     Continue rebase after resolving conflicts',
  '    git rebase --abort        Abort current rebase',
  '    git reset [--soft|--mixed|--hard] <ref>',
  '    git revert <commit>       Revert an existing commit',
  '    git cherry-pick <commit>  Apply changes from a commit',
  '    git stash [pop|list]      Stash or restore local changes',
].join('\n');

/**
 * Tokenizes shell input respecting single and double quotes.
 */
function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }

  if (current.length > 0) tokens.push(current);
  return tokens;
}

export function executeCommand(
  state: RepoState,
  rawInput: string
): CommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      state,
      stdout: '',
      stderr: '',
      isError: false,
      mutated: false,
    };
  }

  // Handle echo "text" > file redirection before standard tokenizing
  const echoMatch = trimmed.match(/^echo\s+(.+?)\s*(>>?)\s*(\S+)$/s);
  if (echoMatch) {
    let text = echoMatch[1].trim();
    if (
      (text.startsWith('"') && text.endsWith('"')) ||
      (text.startsWith("'") && text.endsWith("'"))
    ) {
      text = text.slice(1, -1);
    }
    const op = echoMatch[2];
    const file = echoMatch[3];
    const prev = state.workingTree[file] ?? '';
    const nextContent =
      op === '>>' && prev.length > 0 ? `${prev.replace(/\n$/, '')}\n${text}` : text;
    const nextState = updateWorkingFile(state, file, nextContent);
    return {
      state: nextState,
      stdout: '',
      stderr: '',
      isError: false,
      mutated: true,
      actionTag: 'echo',
    };
  }

  const tokens = tokenize(trimmed);
  const cmd = tokens[0];
  const args = tokens.slice(1);

  if (cmd === 'clear') {
    return {
      state,
      stdout: '',
      stderr: '',
      isError: false,
      mutated: false,
      clearScreen: true,
    };
  }

  if (cmd === 'help') {
    return {
      state,
      stdout: HELP_TEXT,
      stderr: '',
      isError: false,
      mutated: false,
    };
  }

  if (cmd === 'ls') {
    const files = Object.keys(state.workingTree).sort();
    return {
      state,
      stdout: files.join('  '),
      stderr: '',
      isError: false,
      mutated: false,
    };
  }

  if (cmd === 'cat') {
    const file = args[0];
    if (!file) {
      return {
        state,
        stdout: '',
        stderr: 'cat: missing file operand',
        isError: true,
        mutated: false,
      };
    }
    if (state.workingTree[file] === undefined) {
      return {
        state,
        stdout: '',
        stderr: `cat: ${file}: No such file or directory`,
        isError: true,
        mutated: false,
      };
    }
    return {
      state,
      stdout: state.workingTree[file],
      stderr: '',
      isError: false,
      mutated: false,
    };
  }

  if (cmd !== 'git') {
    return {
      state,
      stdout: '',
      stderr: `command not found: ${cmd}. Type "help" for available commands.`,
      isError: true,
      mutated: false,
    };
  }

  const sub = args[0];
  const subArgs = args.slice(1);

  if (!sub) {
    return {
      state,
      stdout: HELP_TEXT,
      stderr: '',
      isError: false,
      mutated: false,
    };
  }

  const wrap = (
    res: ReturnType<typeof gitStatus>,
    mutated: boolean
  ): CommandResult => ({
    ...res,
    mutated: mutated && res.state !== state,
  });

  switch (sub) {
    case 'init':
      return wrap(gitInit(state), false);

    case 'status':
      return wrap(gitStatus(state), false);

    case 'add': {
      if (!subArgs[0]) {
        return {
          state,
          stdout: '',
          stderr: 'Nothing specified, nothing added.',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitAdd(state, subArgs[0]), true);
    }

    case 'commit': {
      const mIdx = subArgs.indexOf('-m');
      if (mIdx === -1 || subArgs[mIdx + 1] === undefined) {
        return {
          state,
          stdout: '',
          stderr: 'error: switch `m` requires a value. Usage: git commit -m "message"',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitCommit(state, subArgs[mIdx + 1]), true);
    }

    case 'log':
      return wrap(gitLog(state, subArgs.includes('--oneline') || subArgs.length === 0), false);

    case 'diff':
      return wrap(gitDiff(state), false);

    case 'branch': {
      if (subArgs[0] === '-d' || subArgs[0] === '-D') {
        return wrap(gitBranch(state, subArgs[1], true), true);
      }
      return wrap(gitBranch(state, subArgs[0], false), Boolean(subArgs[0]));
    }

    case 'checkout': {
      if (subArgs[0] === '-b') {
        if (!subArgs[1]) {
          return {
            state,
            stdout: '',
            stderr: 'error: switch `b` requires a branch name',
            isError: true,
            mutated: false,
          };
        }
        return wrap(gitCheckout(state, subArgs[1], true), true);
      }
      if (!subArgs[0]) {
        return {
          state,
          stdout: '',
          stderr: 'fatal: missing branch or commit reference',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitCheckout(state, subArgs[0], false), true);
    }

    case 'switch': {
      if (subArgs[0] === '-c') {
        if (!subArgs[1]) {
          return {
            state,
            stdout: '',
            stderr: 'error: switch `c` requires a branch name',
            isError: true,
            mutated: false,
          };
        }
        return wrap(gitSwitch(state, subArgs[1], true), true);
      }
      if (!subArgs[0]) {
        return {
          state,
          stdout: '',
          stderr: 'fatal: missing branch name',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitSwitch(state, subArgs[0], false), true);
    }

    case 'merge': {
      if (subArgs[0] === '--continue') {
        return wrap(gitMergeContinue(state), true);
      }
      if (subArgs[0] === '--abort') {
        return wrap(gitMergeAbort(state), true);
      }
      if (!subArgs[0]) {
        return {
          state,
          stdout: '',
          stderr: 'fatal: no branch specified for merge',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitMerge(state, subArgs[0]), true);
    }

    case 'rebase': {
      if (subArgs[0] === '--continue') {
        return wrap(gitRebaseContinue(state), true);
      }
      if (subArgs[0] === '--abort') {
        return wrap(gitRebaseAbort(state), true);
      }
      if (!subArgs[0]) {
        return {
          state,
          stdout: '',
          stderr: 'fatal: no upstream branch specified for rebase',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitRebase(state, subArgs[0]), true);
    }

    case 'reset': {
      let mode: 'soft' | 'mixed' | 'hard' = 'mixed';
      let target = 'HEAD';
      for (const a of subArgs) {
        if (a === '--soft') mode = 'soft';
        else if (a === '--mixed') mode = 'mixed';
        else if (a === '--hard') mode = 'hard';
        else target = a;
      }
      return wrap(gitReset(state, target, mode), true);
    }

    case 'revert': {
      if (!subArgs[0]) {
        return {
          state,
          stdout: '',
          stderr: 'fatal: missing commit reference',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitRevert(state, subArgs[0]), true);
    }

    case 'cherry-pick': {
      if (!subArgs[0]) {
        return {
          state,
          stdout: '',
          stderr: 'fatal: missing commit reference',
          isError: true,
          mutated: false,
        };
      }
      return wrap(gitCherryPick(state, subArgs[0]), true);
    }

    case 'stash': {
      if (!subArgs[0] || subArgs[0] === 'push') {
        return wrap(gitStashPush(state, subArgs.slice(1).join(' ')), true);
      }
      if (subArgs[0] === 'pop') {
        return wrap(gitStashPop(state), true);
      }
      if (subArgs[0] === 'list') {
        return wrap(gitStashList(state), false);
      }
      return {
        state,
        stdout: '',
        stderr: `error: unknown stash subcommand '${subArgs[0]}'`,
        isError: true,
        mutated: false,
      };
    }

    default:
      return {
        state,
        stdout: '',
        stderr: `git: '${sub}' is not a git command. See 'help'.`,
        isError: true,
        mutated: false,
      };
  }
}
