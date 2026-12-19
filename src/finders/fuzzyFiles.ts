import * as cp from 'child_process';
import * as vscode from 'vscode';
import { logError } from '../logger';

/**
 * Filter `input` (a newline-terminated list of paths) with `fzf --filter`.
 * The list comes from FileListCache, so no directory walk happens per query.
 */
export function fuzzyFiles(
    input: Buffer,
    query: string,
    signal?: AbortSignal
): Promise<string[]> {
    return new Promise<string[]>((resolve) => {
        if (signal?.aborted) { resolve([]); return; }

        const fzfBin = vscode.workspace.getConfiguration('vscope.fzf').get<string>('path', '') || 'fzf';
        const fzf = cp.spawn(fzfBin, ['--filter', query, '--scheme=path'], { stdio: ['pipe', 'pipe', 'pipe'] });

        const abort = () => { if (!fzf.killed) fzf.kill(); resolve([]); };
        signal?.addEventListener('abort', abort, { once: true });

        // fzf may exit (or be killed on abort) before reading everything: ignore EPIPE.
        fzf.stdin.on('error', () => {});
        fzf.stdin.end(input);

        let stdout = '';
        fzf.stdout.setEncoding('utf8');
        fzf.stdout.on('data', (d: string) => { stdout += d; });

        fzf.on('close', () => {
            signal?.removeEventListener('abort', abort);
            if (signal?.aborted) return;
            resolve(stdout.split('\n').filter(Boolean).map(normalize));
        });

        fzf.on('error', (err: NodeJS.ErrnoException) => {
            signal?.removeEventListener('abort', abort);
            if (signal?.aborted) return;
            logError('fuzzyFiles.fzf', err);
            if (err.code === 'ENOENT') {
                vscode.window.showWarningMessage(
                    `VScope: fzf binary not found ("${fzfBin}"). Install fzf or set vscope.fzf.path.`
                );
            }
            resolve([]);
        });
    });
}

function normalize(p: string): string {
    return p.replace(/\\/g, '/');
}
