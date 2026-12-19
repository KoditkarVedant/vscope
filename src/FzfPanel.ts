import * as vscode from 'vscode';
import * as path from 'path';
import { SearchEngine } from './SearchEngine';
import { PreviewProvider } from './PreviewProvider';
import type { PanelMode } from './messages';
import type { DocumentSymbolsContext, ReferencesContext } from './pickers';

export type ReferenceContext = ReferencesContext;
export type { DocumentSymbolsContext };

/** What Resume reopens: the last picker's mode, query and the context it was opened with. */
interface PickerSession {
    mode:                    PanelMode;
    query:                   string;
    referenceContext?:       ReferenceContext;
    documentSymbolsContext?: DocumentSymbolsContext;
}

export class FzfPanel {
    public static currentPanel: FzfPanel | undefined;
    private static _lastSession: PickerSession | undefined;

    private readonly _panel: vscode.WebviewPanel;
    private readonly _search: SearchEngine;
    private readonly _preview: PreviewProvider;
    private _disposables: vscode.Disposable[] = [];
    private _ready = false;
    private _lastQuery = '';
    private _referenceContext: ReferenceContext | undefined;
    private _documentSymbolsContext: DocumentSymbolsContext | undefined;
    private _pendingQuery: string | undefined;

    /** Reopen the last picker with its mode and query; Find Files if there is none yet. */
    public static resume(context: vscode.ExtensionContext): void {
        const s = FzfPanel._lastSession;
        if (!s) {
            FzfPanel.createOrShow(context, 'files');
            return;
        }
        FzfPanel.createOrShow(context, s.mode, s.referenceContext, s.documentSymbolsContext, s.query || undefined);
    }

    public static createOrShow(
        context: vscode.ExtensionContext,
        mode: PanelMode = 'files',
        referenceContext?: ReferenceContext,
        documentSymbolsContext?: DocumentSymbolsContext,
        initialQuery?: string,
    ) {
        const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!workspaceRoot) {
            vscode.window.showErrorMessage('VScope: No workspace folder is open.');
            return;
        }

        if (FzfPanel.currentPanel) {
            if (mode === 'references' && referenceContext) {
                FzfPanel.currentPanel._enterReferencesMode(referenceContext);
            } else if (mode === 'diagnostics') {
                FzfPanel.currentPanel._enterDiagnosticsMode();
            } else if (mode === 'openEditors') {
                FzfPanel.currentPanel._enterOpenEditorsMode();
            } else if (mode === 'documentSymbols' && documentSymbolsContext) {
                FzfPanel.currentPanel._enterDocumentSymbolsMode(documentSymbolsContext);
            } else if (mode === 'workspaceSymbols') {
                FzfPanel.currentPanel.setMode('workspaceSymbols');
            } else {
                FzfPanel.currentPanel.setMode(mode);
            }
            if (initialQuery) FzfPanel.currentPanel._setQuery(initialQuery);
            FzfPanel.currentPanel._panel.reveal(vscode.ViewColumn.One);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'vscope',
            'VScope',
            vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(context.extensionUri, 'media'),
                    vscode.Uri.joinPath(context.extensionUri, 'out', 'webview'),
                ],
                retainContextWhenHidden: true,
            }
        );

        const instance = new FzfPanel(panel, context.extensionUri, workspaceRoot, mode);
        FzfPanel.currentPanel = instance;
        if (initialQuery) instance._setQuery(initialQuery);

        if (mode === 'references' && referenceContext) {
            instance._enterReferencesMode(referenceContext);
        } else if (mode === 'diagnostics') {
            instance._enterDiagnosticsMode();
        } else if (mode === 'openEditors') {
            instance._enterOpenEditorsMode();
        } else if (mode === 'documentSymbols' && documentSymbolsContext) {
            instance._enterDocumentSymbolsMode(documentSymbolsContext);
        }
    }

    private constructor(
        panel: vscode.WebviewPanel,
        extensionUri: vscode.Uri,
        workspaceRoot: string,
        mode: PanelMode
    ) {
        this._panel = panel;

        const post = (msg: object) => this._panel.webview.postMessage(msg);
        this._search  = new SearchEngine(workspaceRoot, post, mode);
        this._preview = new PreviewProvider(workspaceRoot, post);

        this._panel.webview.html = this._buildHtml(extensionUri);
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
        this._panel.onDidChangeViewState(
            (e) => setContext(e.webviewPanel.visible),
            null,
            this._disposables
        );
        this._panel.webview.onDidReceiveMessage(
            (msg) => this._handleMessage(msg),
            null,
            this._disposables
        );

        setContext(true);
        if (mode === 'files') {
            this._search.startBrowse();
        }
    }

    /**
     * Fill the search input with `value` and run it. Must follow setMode: switching mode
     * clears the input. Before the webview has loaded, hold it until the ready message.
     */
    private _setQuery(value: string): void {
        this._lastQuery = value;
        if (this._ready) {
            this._panel.webview.postMessage({ type: 'setQuery', value });
        } else {
            this._pendingQuery = value;
        }
    }

    public setMode(mode: PanelMode): void {
        this._lastQuery = ''; // a new mode starts with an empty input
        this._search.setMode(mode);
        this._panel.webview.postMessage({ type: 'setMode', mode });
    }

    private async _enterReferencesMode(ctx: ReferenceContext): Promise<void> {
        this._referenceContext = ctx;
        this._lastQuery = '';
        this._panel.webview.postMessage({ type: 'setMode', mode: 'references' });
        await this._search.runReferences(ctx);
    }

    private async _enterDiagnosticsMode(): Promise<void> {
        this._lastQuery = '';
        this._panel.webview.postMessage({ type: 'setMode', mode: 'diagnostics' });
        await this._search.runDiagnostics();
    }

    private async _enterOpenEditorsMode(): Promise<void> {
        this._lastQuery = '';
        this._panel.webview.postMessage({ type: 'setMode', mode: 'openEditors' });
        await this._search.runOpenEditors();
    }

    private async _enterDocumentSymbolsMode(ctx: DocumentSymbolsContext): Promise<void> {
        this._documentSymbolsContext = ctx;
        this._lastQuery = '';
        this._panel.webview.postMessage({ type: 'setMode', mode: 'documentSymbols' });
        await this._search.runDocumentSymbols(ctx);
    }

    public postToWebview(msg: object): void {
        this._panel.webview.postMessage(msg);
    }

    public dispose(): void {
        const mode = this._search.mode;
        FzfPanel._lastSession = {
            mode,
            query: this._lastQuery,
            referenceContext:       mode === 'references' ? this._referenceContext : undefined,
            documentSymbolsContext: mode === 'documentSymbols' ? this._documentSymbolsContext : undefined,
        };
        setContext(false);
        this._search.cancelPending();
        this._preview.dispose();
        FzfPanel.currentPanel = undefined;
        this._panel.dispose();
        this._disposables.forEach((d) => d.dispose());
    }

    private async _handleMessage(msg: { type: string; value?: string; query?: string; file?: string; line?: number; col?: number; length?: number; chunkIndex?: number }) {
        switch (msg.type) {
            case 'query':
                this._lastQuery = msg.value ?? '';
                await this._search.handleQuery(msg.value ?? '');
                break;

            case 'preview':
                if (msg.file) this._preview.schedule(msg.file, msg.line, msg.col, msg.length);
                break;

            case 'loadMorePreview':
                if (msg.file && msg.chunkIndex !== undefined) {
                    await this._preview.loadChunk(msg.file, msg.chunkIndex);
                }
                break;

            case 'select':
                if (msg.query !== undefined) this._lastQuery = msg.query;
                if (msg.file) {
                    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
                    if (!workspaceRoot) return;
                    const abs = path.join(workspaceRoot, msg.file);
                    const uri = vscode.Uri.file(abs);
                    if (msg.line !== undefined) {
                        const line = msg.line - 1;
                        const col  = (msg.col ?? 1) - 1;
                        await vscode.window.showTextDocument(uri, {
                            selection: new vscode.Range(line, col, line, col),
                        });
                    } else {
                        await vscode.commands.executeCommand('vscode.open', uri);
                    }
                }
                this._panel.dispose();
                break;

            case 'ready':
                this._ready = true;
                this._panel.webview.postMessage({ type: 'setMode', mode: this._search.mode });
                if (this._pendingQuery !== undefined) {
                    this._panel.webview.postMessage({ type: 'setQuery', value: this._pendingQuery });
                    this._pendingQuery = undefined;
                }
                break;

            case 'toggleMode':
                this.setMode(this._search.mode === 'files' ? 'grep' : 'files');
                break;

            case 'close':
                if (msg.query !== undefined) this._lastQuery = msg.query;
                this._panel.dispose();
                break;
        }
    }

    private _buildHtml(extensionUri: vscode.Uri): string {
        const webview = this._panel.webview;
        const nonce = getNonce();
        const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'main.js'));
        const styleUri  = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'media', 'style.css'));

        return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none';
             style-src ${webview.cspSource} 'unsafe-inline';
             script-src 'nonce-${nonce}';">
  <link href="${styleUri}" rel="stylesheet">
  <title>VScope</title>
</head>
<body>
  <div id="overlay">
    <div id="modal">
      <div id="left-pane">
        <div id="results"></div>
        <div id="footer">
          <span>^n ↓ &nbsp;^p ↑</span>
          <span>^u/d preview ↕</span>
          <span>^f/k preview ↔</span>
          <span>alt+,/. zoom pane</span>
          <span>↵/dbl open &nbsp;esc close</span>
        </div>
        <div id="search-bar">
          <button id="mode-btn" title="Toggle between file search and live grep">files</button>
          <span id="prompt">&gt;</span>
          <input id="search-input"
            type="text"
            placeholder="Search files..."
            autocomplete="off"
            spellcheck="false"
            autofocus>
          <span id="counter"></span>
        </div>
      </div>
      <div id="divider"></div>
      <div id="right-pane">
        <div id="preview-title"></div>
        <div id="preview-body"></div>
      </div>
    </div>
  </div>
  <script nonce="${nonce}">window.__pathSep__ = '${process.platform === 'win32' ? '\\\\' : '/'}';</script>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
    }
}

function setContext(active: boolean) {
    vscode.commands.executeCommand('setContext', 'vscope.active', active);
}

function getNonce(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    return Array.from({ length: 32 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}
