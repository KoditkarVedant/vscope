import * as path from 'path';
import * as vscode from 'vscode';
import type { DiagnosticItem } from '../messages';

export function getDiagnostics(workspaceRoot: string): DiagnosticItem[] {
    const all = vscode.languages.getDiagnostics();
    const out: DiagnosticItem[] = [];
    for (const [uri, diags] of all) {
        const file = toRelative(uri.fsPath, workspaceRoot);
        // Skip diagnostics for files outside the workspace.
        if (file.startsWith('../')) continue;
        for (const d of diags) {
            const r = d.range;
            const length =
                r.start.line === r.end.line ? Math.max(0, r.end.character - r.start.character) : 0;
            out.push({
                file,
                line:     r.start.line + 1,
                col:      r.start.character + 1,
                length,
                severity: d.severity as 0 | 1 | 2 | 3,
                message:  d.message.split('\n')[0],
                source:   d.source,
            });
        }
    }
    // Errors first, then by file, then by line — matches telescope.nvim's diagnostic ordering.
    out.sort((a, b) =>
        a.severity - b.severity
        || a.file.localeCompare(b.file)
        || a.line - b.line
    );
    return out;
}

function toRelative(absPath: string, workspaceRoot: string): string {
    const rel = path.relative(workspaceRoot, absPath);
    return rel.replace(/\\/g, '/');
}
