# VScope

Blazing-fast fuzzy file search, live grep and LSP pickers for VS Code, powered by [fzf](https://github.com/junegunn/fzf) and [ripgrep](https://github.com/BurntSushi/ripgrep). Inspired by [Telescope.nvim](https://github.com/nvim-telescope/telescope.nvim).

![VScope in action](https://raw.githubusercontent.com/KoditkarVedant/vscope/main/vscope-shot-video.gif)

## Features

- **Fuzzy file search** — find files by name across your workspace with fzf ranking
- **Live grep** — search file contents with ripgrep as you type
- **Grep word under cursor** — live grep prefilled with the selection or the word at the cursor
- **Resume** — reopen the last picker with its mode and query
- **LSP pickers** — references, definitions, implementations, and type definitions for the symbol under the cursor, ranked by an in-process fzy scorer
- **Diagnostics** — workspace-wide list of errors, warnings, info, and hints with a severity badge
- **Open Editors** — fuzzy-jump across the editors you currently have open across all tab groups
- **Document Symbols** — flat hierarchical view of the active file's classes / functions / variables, indented by depth, with kind badges
- **Workspace Symbols** — live LSP query for symbols across the entire workspace, ranked by the active language server
- **Syntax-highlighted preview** — renders the selected file using your active VS Code theme
- **Split panel UI** — resizable file list and preview pane, draggable divider
- **Virtualized list** — handles large workspaces without slowdown

## Why it's fast

- **No directory walk per keystroke.** The workspace file list is walked once, kept in memory and piped straight into fzf. On a 100k-file tree a query takes ~25 ms instead of ~550 ms, and reopening the picker is instant.
- **Background refresh.** When files are created or deleted (say, by a build), the list is re-walked in the background while searches keep using the current one.
- **Bounded grep.** Live grep stops at `vscope.liveGrep.maxResults` matches and trims huge minified lines, so a one-letter query returns in milliseconds instead of streaming the whole repo.
- **Lazy syntax highlighting.** Grammars load the first time a file of that language is previewed, not all ~370 up front.

## Requirements

- **[fzf](https://github.com/junegunn/fzf#installation)**, used by Find Files:

  | OS | Install |
  |---|---|
  | Windows | `winget install junegunn.fzf` |
  | macOS | `brew install fzf` |
  | Linux | `sudo apt install fzf` (or your distro's package manager) |

  Restart VS Code after installing so it picks up the new `PATH`, or point `vscope.fzf.path` at the binary.
- **[ripgrep](https://github.com/BurntSushi/ripgrep#installation)** — nothing to install: VScope uses the copy bundled with VS Code, falling back to `rg` on your `PATH`, or `vscope.rg.path` if set.

If either tool can't be found, VScope shows one warning with buttons to open the setting or the install instructions.

## Usage

| Action | Keybinding |
|---|---|
| Find files | `alt+; f` |
| Live grep | `alt+; g` |
| Grep word under cursor (or selection) | `alt+; c` |
| Resume last picker (same mode and query) | `alt+; ;` |
| Find LSP references (symbol under cursor) | `alt+; r` |
| Find LSP definitions (symbol under cursor) | `alt+; d` |
| Find LSP implementations (symbol under cursor) | `alt+; i` |
| Find LSP type definitions (symbol under cursor) | `alt+; y` |
| Diagnostics | `alt+; x` |
| Open editors | `alt+; b` |
| Document symbols (active file) | `alt+; s` |
| Workspace symbols | `alt+; w` |
| Move selection down / up | `ctrl+n` / `ctrl+p` |
| Scroll preview down / up | `ctrl+d` / `ctrl+u` |
| Scroll preview left / right | `ctrl+f` / `ctrl+k` |
| Zoom file list / preview pane | `alt+,` / `alt+.` |
| Open selected file | `Enter` or double-click |
| Close | `Escape` |

Switch between file search and grep with the **files** / **grep** button or by pressing `Escape` when a pane is zoomed.

## Settings

| Setting | Default | Description |
|---|---|---|
| `vscope.fzf.path` | `""` | Path to the `fzf` binary. Empty uses `fzf` from your `PATH`. |
| `vscope.rg.path` | `""` | Path to the `ripgrep` binary. Empty uses the copy bundled with VS Code, then `rg` on your `PATH`. |
| `vscope.findFiles.showHidden` | `true` | Include hidden files and directories in file search. |
| `vscope.findFiles.respectGitignore` | `true` | Exclude files listed in `.gitignore` from file search. |
| `vscope.findFiles.exclude` | `["**/node_modules/**", "**/.git/**"]` | Glob patterns to exclude from file search. |
| `vscope.findFiles.additionalArgs` | `[]` | Extra `ripgrep` arguments for file search (e.g. `["--follow"]`). |
| `vscope.liveGrep.showHidden` | `true` | Include hidden files and directories in live grep. |
| `vscope.liveGrep.respectGitignore` | `true` | Skip files listed in `.gitignore` during live grep. |
| `vscope.liveGrep.exclude` | `["**/node_modules/**", "**/.git/**"]` | Glob patterns to exclude from live grep. |
| `vscope.liveGrep.additionalArgs` | `[]` | Extra `ripgrep` arguments for live grep (e.g. `["--type", "ts"]`). |
| `vscope.liveGrep.maxResults` | `20000` | Stop live grep after this many matches; the counter shows `N+` when the limit is hit. |

## Customizing Keybindings

All keybindings can be rebound via VS Code's keybindings editor:

1. Open the editor with `Ctrl+K Ctrl+S` (macOS: `Cmd+K Cmd+S`)
2. Search for `vscope`
3. Click the pencil icon next to any binding and press your preferred key combination

The in-panel navigation keys (`ctrl+n`, `ctrl+p`, etc.) only fire while VScope is open — they won't interfere with your normal editor bindings.

## Development

| Command | What it does |
|---|---|
| `npm run compile` / `npm run watch` | Build the extension (press `F5` in VS Code to launch an Extension Development Host) |
| `npm test` | Unit tests (`node:test`, no VS Code needed) |
| `npm run check-types` | TypeScript type-check |
| `npm run bench -- --root <dir> --rg <rg> --fzf <fzf>` | Time Find Files queries on a real or generated tree |
| `npm run bench:highlighter` | Time syntax-highlighter startup, eager vs lazy grammars |

CI runs the type-check, tests and packaging on Linux, Windows and macOS for every pull request.
