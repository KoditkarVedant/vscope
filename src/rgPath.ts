import * as fs from 'fs';
import * as vscode from 'vscode';
import { rgCandidates } from './rgCandidates';

// VS Code ships ripgrep internally — resolve to its absolute path so spawn works regardless
// of the user's PATH (notably broken on macOS when VS Code is launched from Finder/Spotlight,
// where /opt/homebrew/bin and /usr/local/bin are absent from the inherited env).
//
// Falls back to the bare command name, letting Node's PATH lookup find a system install.

let _cached: string | null = null;

export function getRgPath(): string {
    // An explicit setting always wins and is re-read each time, so changing it needs no reload.
    const configured = vscode.workspace.getConfiguration('vscope.rg').get<string>('path', '').trim();
    if (configured) return configured;

    if (_cached) return _cached;

    const exe = process.platform === 'win32' ? 'rg.exe' : 'rg';

    for (const candidate of rgCandidates(vscode.env.appRoot, process.platform, process.arch)) {
        try {
            fs.accessSync(candidate, fs.constants.X_OK);
            _cached = candidate;
            return candidate;
        } catch { /* try next */ }
    }

    _cached = exe;
    return _cached;
}
