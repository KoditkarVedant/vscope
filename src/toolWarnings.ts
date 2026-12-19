import * as vscode from 'vscode';

// Each warning shows once per session. Without this, a missing binary re-fires on every
// keystroke (a query runs per keypress) and stacks toasts.
const _shown = new Set<string>();

function warnOnce(key: string, message: string, settingId: string, helpUrl: string): void {
    if (_shown.has(key)) return;
    _shown.add(key);
    const openSettings = 'Open Settings';
    const install      = 'Install Instructions';
    void vscode.window.showWarningMessage(message, openSettings, install).then((choice) => {
        if (choice === openSettings) {
            void vscode.commands.executeCommand('workbench.action.openSettings', settingId);
        } else if (choice === install) {
            void vscode.env.openExternal(vscode.Uri.parse(helpUrl));
        }
    });
}

export function warnFzfMissing(bin: string): void {
    warnOnce(
        'fzf',
        `VScope: fzf was not found ("${bin}"). Find Files needs it. Install fzf and restart VS Code, or set vscope.fzf.path.`,
        'vscope.fzf.path',
        'https://github.com/junegunn/fzf#installation'
    );
}

export function warnRgMissing(): void {
    warnOnce(
        'rg',
        'VScope: ripgrep (rg) was not found, so Live Grep cannot run. Install ripgrep or set vscope.rg.path.',
        'vscope.rg.path',
        'https://github.com/BurntSushi/ripgrep#installation'
    );
}

/** True for the error Node raises when a spawned binary does not exist. */
export function isMissingBinary(err: unknown): boolean {
    return (err as NodeJS.ErrnoException | undefined)?.code === 'ENOENT';
}
