import * as path from 'path';

/**
 * Where VS Code may keep its bundled ripgrep, most likely first. Layouts have
 * moved between releases, so every known one is listed:
 *  - older builds:  @vscode/ripgrep/bin/rg  and  vscode-ripgrep/bin/rg
 *  - newer builds:  @vscode/ripgrep-universal/bin/<platform>-<arch>/rg
 * Each is tried under node_modules.asar.unpacked first (native binaries can't
 * run from inside an asar), then plain node_modules.
 */
export function rgCandidates(appRoot: string, platform: string, arch: string): string[] {
    const exe = platform === 'win32' ? 'rg.exe' : 'rg';
    const targets = [
        ['@vscode', 'ripgrep', 'bin', exe],
        ['@vscode', 'ripgrep-universal', 'bin', `${platform}-${arch}`, exe],
        ['vscode-ripgrep', 'bin', exe],
    ];
    const out: string[] = [];
    for (const base of ['node_modules.asar.unpacked', 'node_modules']) {
        for (const t of targets) out.push(path.join(appRoot, base, ...t));
    }
    return out;
}
