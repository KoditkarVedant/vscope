import * as path from 'path';
import * as vscode from 'vscode';
import type { OpenEditorItem } from '../messages';

export function getOpenEditors(workspaceRoot: string): OpenEditorItem[] {
    const out: OpenEditorItem[] = [];
    const seen = new Set<string>();
    for (const group of vscode.window.tabGroups.all) {
        for (const tab of group.tabs) {
            const uri = uriOf(tab.input);
            if (!uri || uri.scheme !== 'file') continue;
            const file = toRelative(uri.fsPath, workspaceRoot);
            // Dedupe — the same file open in a split shows up once per tab group.
            if (seen.has(file)) continue;
            seen.add(file);
            out.push({
                file,
                label:  tab.label,
                dirty:  tab.isDirty,
                pinned: tab.isPinned,
                active: tab.isActive,
            });
        }
    }
    return out;
}

function uriOf(input: unknown): vscode.Uri | null {
    if (input instanceof vscode.TabInputText)      return input.uri;
    if (input instanceof vscode.TabInputTextDiff)  return input.modified;
    if (input instanceof vscode.TabInputNotebook)  return input.uri;
    return null;
}

function toRelative(absPath: string, workspaceRoot: string): string {
    const rel = path.relative(workspaceRoot, absPath);
    if (rel.startsWith('..')) return absPath.replace(/\\/g, '/');
    return rel.replace(/\\/g, '/');
}
