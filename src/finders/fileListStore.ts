import * as vscode from 'vscode';
import { logError } from '../logger';
import { FileListCache } from './fileListCache';
import { streamFiles } from './files';
import { readRgFilesConfig } from './rgFilesArgs';

// One cache per workspace root, shared by every panel instance. Panels are
// disposed on each selection, so the cache has to outlive them to be worth having.

const _caches = new Map<string, FileListCache>();
let _configWatcherInstalled = false;

// Searches keep using the current list while a refresh runs, so this only bounds how
// many background walks a noisy build (bursts of create/delete events) can trigger.
const REFRESH_DEBOUNCE_MS = 500;

export function getFileListCache(workspaceRoot: string): FileListCache {
    const existing = _caches.get(workspaceRoot);
    if (existing) return existing;

    const cache = new FileListCache(
        (signal) => streamFiles(workspaceRoot, signal),
        (err) => logError('fileListCache', err)
    );

    // Only creates and deletes change the list; edits to existing files don't. They trigger
    // a background refresh: searches stay instant on the current list until it lands.
    const watcher = vscode.workspace.createFileSystemWatcher(
        new vscode.RelativePattern(workspaceRoot, '**/*'),
        false, true, false
    );

    let timer: ReturnType<typeof setTimeout> | null = null;
    const onEvent = (uri: vscode.Uri) => {
        if (isIgnoredPath(uri.fsPath)) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => { timer = null; cache.refresh(); }, REFRESH_DEBOUNCE_MS);
    };
    watcher.onDidCreate(onEvent);
    watcher.onDidDelete(onEvent);
    _caches.set(workspaceRoot, cache);

    if (!_configWatcherInstalled) {
        _configWatcherInstalled = true;
        vscode.workspace.onDidChangeConfiguration((e) => {
            // Settings change what the list contains: drop it so results match right away.
            if (e.affectsConfiguration("vscope.findFiles")) {
                for (const c of _caches.values()) c.invalidate();
            }
        });
    }

    return cache;
}

// Paths ripgrep never lists anyway; skip them so `npm install` or a git operation
// doesn't throw the cache away for nothing.
function isIgnoredPath(fsPath: string): boolean {
    const p = fsPath.replace(/\\/g, '/');
    if (p.includes('/.git/')) return true;
    if (p.includes('/node_modules/') && readRgFilesConfig().exclude.includes('**/node_modules/**')) return true;
    return false;
}
