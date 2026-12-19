# Changelog

## 0.2.0

The speed release. Numbers are from the benchmarks in `bench/` (Windows, 100k-file synthetic tree unless noted).

### New

- **Grep Word Under Cursor** (`alt+; c`, command `VScope: Grep Word Under Cursor`) — opens live grep with the selection or the word at the cursor already searched; special characters are escaped so `foo.bar(` matches literally
- **Resume Last Picker** (`alt+; ;`, command `VScope: Resume Last Picker`) — reopens the last picker with its mode and query; References and Document Symbols re-run with the context they were opened with
- `vscope.liveGrep.maxResults` setting (default `20000`) — live grep stops there and the counter shows `N+`
- `vscope.rg.path` setting — point VScope at a specific ripgrep binary
- New icon — a simpler search-lens mark that stays legible at small sizes

### Performance

- **Find Files no longer walks the workspace on every keystroke** — the file list is walked once, kept in memory and piped into fzf: ~550 ms → ~25 ms per query (`main`: 588 → 55 ms), and reopening the picker is instant
- **Background refresh** — file creates/deletes re-walk the list in the background while searches keep using the current one, so builds writing into the workspace no longer bring back the slow walk
- **Syntax highlighter starts ~70× faster** — grammars are registered on first use instead of all ~370 at startup: ~1.8 s → ~25 ms, which also stops the panel stalling while it opens
- **Live grep is bounded** — results are capped (a one-letter query over a 15k-file tree: 41 s / 623 MB of JSON → 141 ms) and very long lines are trimmed around the match; grep debounce 150 → 80 ms

### Fixes

- **Live grep did nothing on current VS Code builds** — VS Code now ships ripgrep under `@vscode/ripgrep-universal`, which VScope didn't look for; Find Files was silently falling back to the much slower `vscode.findFiles` for the same reason
- Non-ASCII file names and grep lines could be garbled when a multi-byte character fell across an output chunk boundary
- On Windows, Find Files queries containing `/` (e.g. `src/util`) returned nothing
- A missing fzf showed a new warning on every keystroke, and a missing ripgrep failed silently — each now warns once, with buttons to open the setting or install instructions
- Text typed into References / Diagnostics / Symbols before the results loaded was ignored once they arrived

### Internal

- CI on Linux, Windows and macOS (type-check, tests, packaging) for every pull request, with the `.vsix` attached
- Benchmarks: `npm run bench` (Find Files) and `npm run bench:highlighter`
- Unit tests 37 → 82

## 0.1.0

### New

- **Workspace Symbols** picker (`alt+; w`, command `VScope: Workspace Symbols`) — live LSP query for symbols across the entire workspace; ranked by the active language server, with kind badges (cls / fn / var / prp / mod) and the symbol's container path

### Notes

- This is the version that closes out the "Telescope parity" picker set — files, live grep, references / definitions / implementations / type-definitions, diagnostics, open editors, document symbols, and workspace symbols are all in. Bumping to 0.1.0 reflects the milestone, not breaking changes

## 0.0.9

### New

- **Diagnostics** picker (`alt+; x`, command `VScope: Diagnostics`) — workspace-wide list of errors, warnings, info, and hints with a severity badge; errors first, then by file and line; filter live with fuzzy match against `severity file:line message`
- **Open Editors** picker (`alt+; b`, command `VScope: Open Editors`) — fuzzy-jump across the editors you currently have open across all tab groups, with dirty (●), pinned (◉), and active (▸) markers
- **Document Symbols** picker (`alt+; s`, command `VScope: Document Symbols`) — flat hierarchical view of the active file's classes / functions / variables, indented by depth, with kind badges (cls / fn / var / prp / mod); filter matches against the symbol name + its container path

### Internal

- Webview state generalized from "references snapshot" to a shared "snapshot" pattern (`snapshotAll` / `snapshotPositions` / `lastSnapshotQuery`), driven by the picker UI's optional `filter` method — references, diagnostics, open editors, and document symbols all flow through the same path

## 0.0.8

### New

- **Find LSP Definitions** picker (`alt+; d`, command `VScope: Find LSP Definitions`) — jump to definition with the Telescope-style picker UI; useful when the symbol has multiple definitions or you want to browse with preview before committing to the jump
- **Find LSP Implementations** picker (`alt+; i`, command `VScope: Find LSP Implementations`) — list all implementations of an interface or abstract method
- **Find LSP Type Definitions** picker (`alt+; y`, command `VScope: Find LSP Type Definitions`) — jump to the type of the symbol under the cursor

### Internal

- Generic `getLspLocations(uri, position, command, workspaceRoot)` finder backs all four LSP pickers (references, definitions, implementations, type definitions) — same row UI, same in-webview fuzzy filter, same preview pane

## 0.0.7

No user-facing changes. Internal refactor and first round of unit tests so future picker work has a stable foundation to build on.

### Internal

- Pickers now follow a shared `Picker` (host) + `PickerUI` (webview) contract under `src/pickers/` and `src/webview/pickers/`, one folder per picker — files, grep, and references each own their own `host.ts` / `ui.js` pair, registered through a small index
- `SearchEngine` slimmed: references go through the registry's `load` path instead of bespoke `beginReferencesLoading` / `loadReferences` methods; webview owns per-keystroke filtering and prefix narrowing for references
- `npm test` runs a `node:test` suite — 37 tests covering the fzy scorer, the ripgrep JSON line parser (including UTF-8 byte-offset conversion), and the references filter's prefix-narrowing fast path

## 0.0.6

### New

- **Find LSP References** picker (`alt+; r`, command `VScope: Find LSP References`) — open a Telescope-style list of references to the symbol under the cursor, with live fuzzy filtering and the same preview pane as the other pickers
- References are ranked by the [fzy](https://github.com/jhawthorn/fzy) scoring algorithm (the same one telescope.nvim uses) and matched characters are highlighted across file path, location, and the matched line

### Improvements

- Unified row colors across file, grep, and references pickers — location and path are muted, primary text uses the active theme's foreground

## 0.0.5

### New

- `vscope.liveGrep.*` configuration settings: `showHidden`, `respectGitignore`, `exclude` (defaults to `node_modules` and `.git`), and `additionalArgs` for passing extra ripgrep arguments
- Live grep matches are now highlighted within the preview line using the editor's find-match color

### Improvements

- Search errors are now logged to the "VScope" Output Channel (View → Output → VScope) instead of failing silently — no UI interruption for non-actionable errors

## 0.0.4

### Breaking changes

- Renamed `vscope.files.*` settings to `vscope.findFiles.*` to match picker name
  - `vscope.files.showHidden` → `vscope.findFiles.showHidden`
  - `vscope.files.respectGitignore` → `vscope.findFiles.respectGitignore`
  - `vscope.files.exclude` → `vscope.findFiles.exclude`
- Removed `vscope.files.maxResults` — file search now returns all matches; the virtualizer handles rendering large lists efficiently

### New

- `vscope.findFiles.additionalArgs` — pass extra arguments to ripgrep for file search (e.g. `["--follow", "--type", "ts"]`)
- Default `vscope.findFiles.exclude` now includes `node_modules` and `.git`
- Loading spinner (codicon-style) shown during live grep searches

### Improvements

- fzf uses `--scheme=path` for filename-aware scoring — matches in filenames rank above matches in directory segments
- Filtered counter now shows `matches / total files` (e.g. `200 / 30213`) instead of `matches / matches`

## 0.0.3

### New

- File search settings: `vscope.files.showHidden`, `vscope.files.respectGitignore`, `vscope.files.exclude`, `vscope.files.maxResults`
- Custom fzf binary path: `vscope.fzf.path`
- Warning notification when the configured fzf binary is not found

### Performance

- Native rg→fzf process pipeline per query — no in-memory file list, lower memory use on large repos
- Counter updates debounced during streaming to reduce UI churn

### Improvements

- No-flicker search transitions: previous results stay visible while a new query runs, with a loading indicator
- Directory portion of file paths displays with the OS-native separator (backslash on Windows)
- Fuzzy match highlights now prefer the filename over the directory path
- Selection highlight dims to inactive style when the VS Code window loses focus

### Marketplace

- New extension icon
- Updated display name and description for better discoverability

### Breaking changes

- Commands renamed to follow VS Code conventions: `vscope.search` → `vscope.findFiles`, `vscope.grep` → `vscope.liveGrep`

### Fixes

- `vscope.files` settings now respected by the VS Code API fallback (when rg is unavailable)
- rg stderr drained to prevent rare process stall on large repos with restricted directories
- Null guard added on workspace folders in the file-open handler

## 0.0.2

- Reduced `.vsix` size from 4.1 MB to ~900 KB by bundling only the 89 language grammars VScope uses and referencing the demo GIF via GitHub URL

## 0.0.1

- Initial release
- Fuzzy file search powered by fzf
- Live grep powered by ripgrep
- Syntax-highlighted preview using your active VS Code theme
- Resizable split panel with virtualized file list
- Keybindings: `alt+; f` to open file search, `alt+; g` to open grep (chord-based, no conflicts on any platform)
- Fixed shell injection vulnerability in fzf spawn on Windows
- Fixed ripgrep not found when VS Code is launched from Finder/Spotlight on macOS
