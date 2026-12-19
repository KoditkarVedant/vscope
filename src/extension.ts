import * as vscode from 'vscode';
import { grepQueryFrom } from './grepQuery';

// FzfPanel pulls in SearchEngine, PreviewProvider, and (transitively) shiki — none of which
// are needed until the user actually invokes a command. Loading them on demand keeps
// activation to just registering the command callbacks.
async function getPanel() {
    const mod = await import('./FzfPanel');
    return mod.FzfPanel;
}

export function activate(context: vscode.ExtensionContext) {
    context.subscriptions.push(
        vscode.commands.registerCommand('vscope.findFiles', async () => {
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'files');
        }),
        vscode.commands.registerCommand('vscope.liveGrep', async () => {
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'grep');
        }),
        vscode.commands.registerCommand('vscope.resume', async () => {
            const FzfPanel = await getPanel();
            FzfPanel.resume(context);
        }),
        vscode.commands.registerCommand('vscope.grepWord', async () => {
            // Selection (single line) wins, then the word under the cursor; with neither,
            // this behaves like plain Live Grep.
            const editor = vscode.window.activeTextEditor;
            let query: string | undefined;
            if (editor) {
                const { document, selection } = editor;
                const wordRange = document.getWordRangeAtPosition(selection.active);
                query = grepQueryFrom(
                    selection.isEmpty ? '' : document.getText(selection),
                    wordRange ? document.getText(wordRange) : undefined
                );
            }
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'grep', undefined, undefined, query);
        }),
        vscode.commands.registerCommand('vscope.lspReferences', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('VScope: Open a file and place the cursor on a symbol to find references.');
                return;
            }
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'references', {
                uri: editor.document.uri,
                position: editor.selection.active,
                command: 'vscode.executeReferenceProvider',
            });
        }),
        vscode.commands.registerCommand('vscope.lspDefinitions', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('VScope: Open a file and place the cursor on a symbol to jump to its definition.');
                return;
            }
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'references', {
                uri: editor.document.uri,
                position: editor.selection.active,
                command: 'vscode.executeDefinitionProvider',
            });
        }),
        vscode.commands.registerCommand('vscope.lspImplementations', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('VScope: Open a file and place the cursor on a symbol to find its implementations.');
                return;
            }
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'references', {
                uri: editor.document.uri,
                position: editor.selection.active,
                command: 'vscode.executeImplementationProvider',
            });
        }),
        vscode.commands.registerCommand('vscope.diagnostics', async () => {
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'diagnostics');
        }),
        vscode.commands.registerCommand('vscope.openEditors', async () => {
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'openEditors');
        }),
        vscode.commands.registerCommand('vscope.workspaceSymbols', async () => {
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'workspaceSymbols');
        }),
        vscode.commands.registerCommand('vscope.documentSymbols', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('VScope: Open a file to browse its symbols.');
                return;
            }
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'documentSymbols', undefined, { uri: editor.document.uri });
        }),
        vscode.commands.registerCommand('vscope.lspTypeDefinitions', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('VScope: Open a file and place the cursor on a symbol to find its type definition.');
                return;
            }
            const FzfPanel = await getPanel();
            FzfPanel.createOrShow(context, 'references', {
                uri: editor.document.uri,
                position: editor.selection.active,
                command: 'vscode.executeTypeDefinitionProvider',
            });
        }),
        vscode.commands.registerCommand('vscope.keydown', async (action: string) => {
            const FzfPanel = await getPanel();
            FzfPanel.currentPanel?.postToWebview({ type: 'nav', action });
        })
    );
}

export function deactivate() {}
