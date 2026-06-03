import * as path from 'path';
import * as vscode from 'vscode';
import type { WorkspaceSymbolItem } from '../messages';
import { logError } from '../logger';

/**
 * Query the language server's workspace-symbol provider. The provider is
 * expected to do its own fuzzy match against `query` — we just normalize the
 * results into the picker's row shape and filter out results outside the
 * workspace.
 */
export async function getWorkspaceSymbols(
    query: string,
    workspaceRoot: string,
    signal?: AbortSignal,
): Promise<WorkspaceSymbolItem[]> {
    if (signal?.aborted) return [];

    let raw: vscode.SymbolInformation[] | undefined;
    try {
        raw = await vscode.commands.executeCommand(
            'vscode.executeWorkspaceSymbolProvider',
            query,
        );
    } catch (err) {
        logError('workspaceSymbols.executeProvider', err);
        return [];
    }
    if (!raw || signal?.aborted) return [];

    const out: WorkspaceSymbolItem[] = [];
    for (const s of raw) {
        const uri = s.location.uri;
        if (uri.scheme !== 'file') continue;
        const file = toRelative(uri.fsPath, workspaceRoot);
        const r = s.location.range;
        out.push({
            file,
            line:      r.start.line + 1,
            col:       r.start.character + 1,
            length:    r.start.line === r.end.line ? Math.max(0, r.end.character - r.start.character) : 0,
            name:      s.name,
            kind:      s.kind,
            container: s.containerName || '',
        });
    }
    return out;
}

function toRelative(absPath: string, workspaceRoot: string): string {
    const rel = path.relative(workspaceRoot, absPath);
    if (rel.startsWith('..')) return absPath.replace(/\\/g, '/');
    return rel.replace(/\\/g, '/');
}
