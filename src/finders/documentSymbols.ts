import * as path from 'path';
import * as vscode from 'vscode';
import type { DocumentSymbolItem } from '../messages';
import { logError } from '../logger';

export async function getDocumentSymbols(
    uri: vscode.Uri,
    workspaceRoot: string,
    signal?: AbortSignal,
): Promise<DocumentSymbolItem[]> {
    if (signal?.aborted) return [];

    let raw: vscode.DocumentSymbol[] | vscode.SymbolInformation[] | undefined;
    try {
        raw = await vscode.commands.executeCommand(
            'vscode.executeDocumentSymbolProvider',
            uri,
        );
    } catch (err) {
        logError('documentSymbols.executeProvider', err);
        return [];
    }
    if (!raw || signal?.aborted) return [];

    const file = toRelative(uri.fsPath, workspaceRoot);
    const out: DocumentSymbolItem[] = [];

    if (raw.length > 0 && isDocumentSymbol(raw[0])) {
        flatten(raw as vscode.DocumentSymbol[], file, '', 0, out);
    } else {
        // Fallback for providers that still return SymbolInformation[].
        for (const s of raw as vscode.SymbolInformation[]) {
            const r = s.location.range;
            out.push({
                file,
                line:      r.start.line + 1,
                col:       r.start.character + 1,
                length:    r.start.line === r.end.line ? Math.max(0, r.end.character - r.start.character) : 0,
                name:      s.name,
                detail:    '',
                kind:      s.kind,
                container: s.containerName || '',
                depth:     0,
            });
        }
    }

    return out;
}

function flatten(
    symbols: vscode.DocumentSymbol[],
    file: string,
    container: string,
    depth: number,
    out: DocumentSymbolItem[],
): void {
    for (const s of symbols) {
        const r = s.selectionRange;
        out.push({
            file,
            line:      r.start.line + 1,
            col:       r.start.character + 1,
            length:    r.start.line === r.end.line ? Math.max(0, r.end.character - r.start.character) : 0,
            name:      s.name,
            detail:    s.detail ?? '',
            kind:      s.kind,
            container,
            depth,
        });
        if (s.children && s.children.length > 0) {
            const next = container ? `${container}›${s.name}` : s.name;
            flatten(s.children, file, next, depth + 1, out);
        }
    }
}

function isDocumentSymbol(s: vscode.DocumentSymbol | vscode.SymbolInformation): s is vscode.DocumentSymbol {
    return Array.isArray((s as vscode.DocumentSymbol).children);
}

function toRelative(absPath: string, workspaceRoot: string): string {
    const rel = path.relative(workspaceRoot, absPath);
    if (rel.startsWith('..')) return absPath.replace(/\\/g, '/');
    return rel.replace(/\\/g, '/');
}
