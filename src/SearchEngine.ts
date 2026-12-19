import { logError } from './logger';
import { isMissingBinary, warnRgMissing } from './toolWarnings';
import type { DiagnosticItem, DocumentSymbolItem, GrepMatch, OpenEditorItem, PanelMode, ToWebviewMessage, WorkspaceSymbolItem } from './messages';
import { createPickerRegistry, type DocumentSymbolsContext, type PickerRegistry, type ReferencesContext } from './pickers';

export class SearchEngine {
    private _mode:        PanelMode;
    private _queryId      = 0;
    private _activeAbort: AbortController | null = null;
    private readonly _registry: PickerRegistry;

    constructor(
        private readonly _workspaceRoot: string,
        private readonly _post: (msg: ToWebviewMessage) => void,
        initialMode: PanelMode
    ) {
        this._mode = initialMode;
        this._registry = createPickerRegistry(_workspaceRoot);
    }

    get mode(): PanelMode { return this._mode; }

    startBrowse(): void {
        this._cancelActive();
        const ctrl = new AbortController();
        this._activeAbort = ctrl;
        const qid = ++this._queryId;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'files', query: '', filtered: false, total: 0 });
        void this._streamBrowse(qid, ctrl.signal);
    }

    setMode(mode: PanelMode): void {
        this._mode = mode;
        this._cancelActive();

        if (mode === 'files') {
            this.startBrowse();
        } else if (mode === 'grep') {
            this._post({ type: 'resultsReset', queryId: ++this._queryId, mode: 'grep', query: '', filtered: false, total: 0 });
        } else if (mode === 'workspaceSymbols') {
            this._post({ type: 'resultsReset', queryId: ++this._queryId, mode: 'workspaceSymbols', query: '', filtered: false, total: 0 });
        }
        // Snapshot modes (references, diagnostics, openEditors, documentSymbols) are initialized by their run*() methods.
    }

    /**
     * Load the references snapshot for a given symbol position. Shows a loading
     * spinner while the LSP call is in flight, then streams the full snapshot to
     * the webview — which owns the per-keystroke filter from this point on.
     */
    async runReferences(ctx: ReferencesContext): Promise<void> {
        this._mode = 'references';
        this._cancelActive();
        const ctrl = new AbortController();
        this._activeAbort = ctrl;
        const { signal } = ctrl;
        const qid = ++this._queryId;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'references', query: '', filtered: true, total: 0 });

        let matches: GrepMatch[] = [];
        try {
            matches = await this._registry.references.load!(ctx, signal);
        } catch (err) {
            logError('runReferences', err);
        }
        if (signal.aborted || qid !== this._queryId) return;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'references', query: '', filtered: false, total: matches.length });
        if (matches.length > 0) {
            this._post({ type: 'resultsAppend', queryId: qid, mode: 'references', items: matches, total: matches.length });
        }
        this._post({ type: 'resultsDone', queryId: qid });
    }

    /**
     * Load the diagnostics snapshot. Synchronous on the host side, but routed
     * through the same reset → append → done wire protocol so the webview's
     * snapshot-filter path handles it identically to references.
     */
    async runDiagnostics(): Promise<void> {
        this._mode = 'diagnostics';
        this._cancelActive();
        const ctrl = new AbortController();
        this._activeAbort = ctrl;
        const { signal } = ctrl;
        const qid = ++this._queryId;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'diagnostics', query: '', filtered: true, total: 0 });

        let items: DiagnosticItem[] = [];
        try {
            items = await this._registry.diagnostics.load!(undefined, signal);
        } catch (err) {
            logError('runDiagnostics', err);
        }
        if (signal.aborted || qid !== this._queryId) return;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'diagnostics', query: '', filtered: false, total: items.length });
        if (items.length > 0) {
            this._post({ type: 'resultsAppend', queryId: qid, mode: 'diagnostics', items, total: items.length });
        }
        this._post({ type: 'resultsDone', queryId: qid });
    }

    /**
     * Load the open-editors snapshot (tabs across all tab groups). Same wire
     * protocol as references / diagnostics; webview owns per-keystroke filter.
     */
    async runOpenEditors(): Promise<void> {
        this._mode = 'openEditors';
        this._cancelActive();
        const ctrl = new AbortController();
        this._activeAbort = ctrl;
        const { signal } = ctrl;
        const qid = ++this._queryId;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'openEditors', query: '', filtered: true, total: 0 });

        let items: OpenEditorItem[] = [];
        try {
            items = await this._registry.openEditors.load!(undefined, signal);
        } catch (err) {
            logError('runOpenEditors', err);
        }
        if (signal.aborted || qid !== this._queryId) return;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'openEditors', query: '', filtered: false, total: items.length });
        if (items.length > 0) {
            this._post({ type: 'resultsAppend', queryId: qid, mode: 'openEditors', items, total: items.length });
        }
        this._post({ type: 'resultsDone', queryId: qid });
    }

    /**
     * Load the document symbols snapshot for the given doc.
     */
    async runDocumentSymbols(ctx: DocumentSymbolsContext): Promise<void> {
        this._mode = 'documentSymbols';
        this._cancelActive();
        const ctrl = new AbortController();
        this._activeAbort = ctrl;
        const { signal } = ctrl;
        const qid = ++this._queryId;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'documentSymbols', query: '', filtered: true, total: 0 });

        let items: DocumentSymbolItem[] = [];
        try {
            items = await this._registry.documentSymbols.load!(ctx, signal);
        } catch (err) {
            logError('runDocumentSymbols', err);
        }
        if (signal.aborted || qid !== this._queryId) return;

        this._post({ type: 'resultsReset', queryId: qid, mode: 'documentSymbols', query: '', filtered: false, total: items.length });
        if (items.length > 0) {
            this._post({ type: 'resultsAppend', queryId: qid, mode: 'documentSymbols', items, total: items.length });
        }
        this._post({ type: 'resultsDone', queryId: qid });
    }

    async handleQuery(value: string): Promise<void> {
        // Snapshot pickers filter in the webview against an in-memory snapshot —
        // matches telescope.nvim / code-telescope. No host work.
        if (
            this._mode === 'references'
            || this._mode === 'diagnostics'
            || this._mode === 'openEditors'
            || this._mode === 'documentSymbols'
        ) return;

        this._cancelActive();
        const ctrl = new AbortController();
        this._activeAbort = ctrl;
        const { signal } = ctrl;
        const qid = ++this._queryId;

        if (this._mode === 'grep') {
            await this._runGrep(value, qid, signal);
            return;
        }

        if (this._mode === 'workspaceSymbols') {
            await this._runWorkspaceSymbols(value, qid, signal);
            return;
        }

        if (!value.trim()) {
            void this._streamBrowse(qid, signal);
            return;
        }

        await this._runFuzzyFiles(value, qid, signal);
    }

    cancelPending(): void {
        this._cancelActive();
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private _cancelActive(): void {
        this._activeAbort?.abort();
        this._activeAbort = null;
    }

    private async _streamBrowse(qid: number, signal: AbortSignal): Promise<void> {
        this._post({ type: 'resultsReset', queryId: qid, mode: 'files', query: '', filtered: false, total: 0 });
        const source = this._registry.files;
        if (!source.browse) return;
        let total = 0;
        try {
            for await (const chunk of source.browse(signal)) {
                if (signal.aborted || qid !== this._queryId) return;
                total += chunk.length;
                this._post({ type: 'resultsAppend', queryId: qid, mode: 'files', items: chunk, total });
            }
        } catch (err) {
            logError('streamBrowse', err);
        }
    }

    private async _runFuzzyFiles(value: string, qid: number, signal: AbortSignal): Promise<void> {
        this._post({ type: 'resultsLoading', queryId: qid, query: value });

        let items: string[] = [];
        try {
            for await (const chunk of this._registry.files.query!(value, signal)) {
                if (signal.aborted || qid !== this._queryId) return;
                items = chunk;
            }
        } catch (err) {
            logError('runFuzzyFiles', err);
            return;
        }
        if (signal.aborted || qid !== this._queryId) return;

        this._post({ type: 'resultsReplace', queryId: qid, mode: 'files', items, total: items.length });
    }

    /**
     * Workspace symbols: every keystroke fires a fresh LSP query. Unlike grep,
     * the provider returns the entire ranked list in one shot, so we emit a
     * single resultsAppend then resultsDone.
     */
    private async _runWorkspaceSymbols(value: string, qid: number, signal: AbortSignal): Promise<void> {
        this._post({ type: 'resultsReset', queryId: qid, mode: 'workspaceSymbols', query: value, filtered: !!value, total: 0 });
        if (!value) return;

        try {
            let total = 0;
            for await (const items of this._registry.workspaceSymbols.query!(value, signal) as AsyncIterable<WorkspaceSymbolItem[]>) {
                if (signal.aborted || qid !== this._queryId) return;
                total += items.length;
                this._post({ type: 'resultsAppend', queryId: qid, mode: 'workspaceSymbols', items, total });
            }
        } catch (err) {
            logError('runWorkspaceSymbols', err);
        } finally {
            if (!signal.aborted && qid === this._queryId) {
                this._post({ type: 'resultsDone', queryId: qid });
            }
        }
    }

    private async _runGrep(value: string, qid: number, signal: AbortSignal): Promise<void> {
        this._post({ type: 'resultsReset', queryId: qid, mode: 'grep', query: value, filtered: !!value, total: 0 });
        if (!value) return;

        let total = 0;
        try {
            for await (const matches of this._registry.grep.query!(value, signal)) {
                if (signal.aborted || qid !== this._queryId) return;
                total += matches.length;
                this._post({ type: 'resultsAppend', queryId: qid, mode: 'grep', items: matches, total });
            }
        } catch (err) {
            logError('runGrep', err);
            if (isMissingBinary(err)) warnRgMissing();
        } finally {
            if (!signal.aborted && qid === this._queryId) {
                const limit = this._registry.grep.limit?.();
                this._post({ type: 'resultsDone', queryId: qid, truncated: limit !== undefined && total >= limit });
            }
        }
    }
}
