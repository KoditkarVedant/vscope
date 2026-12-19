export type PanelMode = 'files' | 'grep' | 'references' | 'diagnostics' | 'openEditors' | 'documentSymbols' | 'workspaceSymbols';

export interface GrepMatch {
    file: string;
    line: number;
    col: number;     // 1-indexed character offset of match start within line
    length: number;  // character length of the matched text
    text: string;
}

export interface DocumentSymbolItem {
    file: string;
    line: number;
    col: number;
    length: number;
    name: string;
    detail: string;
    /** Matches vscode.SymbolKind (0=File, 4=Class, 5=Method, 11=Function, etc.). */
    kind: number;
    /** Parent symbol names joined with "›", empty at top level. */
    container: string;
    /** Nesting depth (0 = top-level symbol). */
    depth: number;
}

export interface WorkspaceSymbolItem {
    file: string;
    line: number;
    col: number;
    length: number;
    name: string;
    /** Matches vscode.SymbolKind. */
    kind: number;
    /** Provider-supplied container name (class, namespace, etc.) — empty when none. */
    container: string;
}

export interface OpenEditorItem {
    file: string;     // workspace-relative for in-workspace tabs, absolute otherwise
    label: string;    // tab label as VS Code displays it
    dirty: boolean;
    pinned: boolean;
    active: boolean;
}

export interface DiagnosticItem {
    file: string;
    line: number;
    col: number;
    length: number;
    /** Matches vscode.DiagnosticSeverity: 0=Error, 1=Warning, 2=Information, 3=Hint. */
    severity: 0 | 1 | 2 | 3;
    message: string;
    source?: string;
}

// ── Webview → Extension ───────────────────────────────────────────────────────

export type FromWebviewMessage =
    | { type: 'query';           value: string }
    | { type: 'preview';         file: string; line?: number; col?: number; length?: number }
    | { type: 'select';          file: string; line?: number; col?: number }
    | { type: 'loadMorePreview'; file: string; chunkIndex: number }
    | { type: 'ready' }
    | { type: 'toggleMode' }
    | { type: 'close' };

// ── Extension → Webview ───────────────────────────────────────────────────────

export type ToWebviewMessage =
    | { type: 'setMode';          mode: PanelMode }
    | { type: 'resultsReset';     queryId: number; mode: PanelMode; query: string; filtered: boolean; total: number }
    | { type: 'resultsAppend';    queryId: number; mode: 'files'; items: string[]; total: number }
    | { type: 'resultsAppend';    queryId: number; mode: 'grep' | 'references';  items: GrepMatch[]; total: number }
    | { type: 'resultsAppend';    queryId: number; mode: 'diagnostics'; items: DiagnosticItem[]; total: number }
    | { type: 'resultsAppend';    queryId: number; mode: 'openEditors'; items: OpenEditorItem[]; total: number }
    | { type: 'resultsAppend';    queryId: number; mode: 'documentSymbols'; items: DocumentSymbolItem[]; total: number }
    | { type: 'resultsAppend';    queryId: number; mode: 'workspaceSymbols'; items: WorkspaceSymbolItem[]; total: number }
    | { type: 'resultsLoading';   queryId: number; query: string }
    | { type: 'resultsReplace';   queryId: number; mode: PanelMode; items: string[] | GrepMatch[]; total: number }
    | { type: 'resultsDone';      queryId: number; truncated?: boolean }
    | { type: 'previewContent';   file: string; html: string; totalChunks: number; loadedChunks: number; line?: number }
    | { type: 'previewChunk';     file: string; html: string; chunkIndex: number }
    | { type: 'nav';              action: string }
    | { type: 'setQuery';         value: string };
