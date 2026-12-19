import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import * as path from 'path';
import { rgCandidates } from '../rgCandidates';

const j = (...p: string[]) => path.join('/app', ...p);

describe('rgCandidates', () => {
    test('includes the ripgrep-universal layout used by newer VS Code builds', () => {
        const c = rgCandidates('/app', 'win32', 'x64');
        assert.ok(c.includes(j('node_modules.asar.unpacked', '@vscode', 'ripgrep-universal', 'bin', 'win32-x64', 'rg.exe')));
    });

    test('still includes the older @vscode/ripgrep and vscode-ripgrep layouts', () => {
        const c = rgCandidates('/app', 'linux', 'x64');
        assert.ok(c.includes(j('node_modules.asar.unpacked', '@vscode', 'ripgrep', 'bin', 'rg')));
        assert.ok(c.includes(j('node_modules', 'vscode-ripgrep', 'bin', 'rg')));
    });

    test('uses platform-arch subdirectory and exe name per platform', () => {
        assert.ok(rgCandidates('/app', 'darwin', 'arm64').includes(j('node_modules.asar.unpacked', '@vscode', 'ripgrep-universal', 'bin', 'darwin-arm64', 'rg')));
        assert.ok(rgCandidates('/app', 'win32', 'arm64').every((p) => !p.endsWith(path.join('bin', 'rg'))));
    });

    test('tries the unpacked-asar location before plain node_modules', () => {
        const c = rgCandidates('/app', 'linux', 'x64');
        assert.ok(c[0].includes('node_modules.asar.unpacked'));
    });
});
