// @ts-check
// Benchmark for the Find Files query path (no VS Code needed).
//
//   node bench/find-files.js --root <dir> [--rg <path>] [--fzf <path>] [--runs 15]
//   node bench/find-files.js --generate <dir> [--files 100000]     # make a synthetic tree
//
// It reproduces the extension's commands (see src/finders/rgFilesArgs.ts and
// fuzzyFiles.ts) and times each strategy per query:
//
//   walk-per-query : rg --files | fzf --filter <q> --scheme=path   (what ships today)
//   cached-list    : fzf --filter <q> --scheme=path fed from an in-memory list
//
// Keep the rg args below in sync with buildRgFilesArgs (defaults).
const cp = require('child_process');
const fs = require('fs');
const path = require('path');

function arg(name, fallback) {
    const i = process.argv.indexOf(`--${name}`);
    return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const RG_ARGS = ['--files', '--hidden', '--glob', '!.git', '--glob', '!**/node_modules/**', '--glob', '!**/.git/**', '--', '.'];
const QUERIES = ['ts', 'main', 'util idx', 'components/btn', 'zzzqq'];

function generate(dir, count) {
    const words = ['alpha', 'beta', 'gamma', 'delta', 'util', 'index', 'main', 'button', 'service', 'model', 'view', 'store'];
    const exts = ['.ts', '.js', '.json', '.md', '.css', '.tsx'];
    let n = 0;
    for (let a = 0; n < count; a++) {
        for (let b = 0; b < 20 && n < count; b++) {
            const d = path.join(dir, `pkg${a % 50}`, `components${a}`, `mod${b}`);
            fs.mkdirSync(d, { recursive: true });
            for (let f = 0; f < 25 && n < count; f++, n++) {
                const name = `${words[(a + b + f) % words.length]}-${words[(f * 3 + b) % words.length]}${f}${exts[(a + f) % exts.length]}`;
                fs.writeFileSync(path.join(d, name), '');
            }
        }
    }
    console.log(`generated ${n} files under ${dir}`);
}

function spawnCollect(cmd, args, cwd, input) {
    return new Promise((resolve, reject) => {
        const p = cp.spawn(cmd, args, { cwd, stdio: ['pipe', 'pipe', 'ignore'] });
        const out = [];
        p.stdout.on('data', (d) => out.push(d));
        p.on('error', reject);
        p.on('close', () => resolve(Buffer.concat(out)));
        if (input) p.stdin.end(input); else p.stdin.end();
    });
}

function walkPerQuery(rg, fzf, root, query) {
    return new Promise((resolve, reject) => {
        const r = cp.spawn(rg, RG_ARGS, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] });
        const f = cp.spawn(fzf, ['--filter', query, '--scheme=path'], { stdio: ['pipe', 'pipe', 'ignore'] });
        const out = [];
        r.stdout.pipe(f.stdin);
        f.stdin.on('error', () => {});
        f.stdout.on('data', (d) => out.push(d));
        r.on('error', reject);
        f.on('error', reject);
        f.on('close', () => resolve(Buffer.concat(out)));
    });
}

function cachedList(fzf, list, query) {
    return spawnCollect(fzf, ['--filter', query, '--scheme=path'], undefined, list);
}

function stats(ms) {
    const s = [...ms].sort((a, b) => a - b);
    const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
    return { median: q(0.5), p95: q(0.95), min: s[0] };
}

async function time(fn) {
    const t = process.hrtime.bigint();
    const res = await fn();
    return { ms: Number(process.hrtime.bigint() - t) / 1e6, res };
}

async function main() {
    const gen = arg('generate');
    if (gen) { generate(path.resolve(gen), Number(arg('files', '100000'))); return; }

    const root = path.resolve(arg('root', '.'));
    const rg = arg('rg', 'rg');
    const fzf = arg('fzf', 'fzf');
    const runs = Number(arg('runs', '15'));

    const build = await time(() => spawnCollect(rg, RG_ARGS, root));
    const list = build.res;
    const count = list.toString('utf8').split('\n').filter(Boolean).length;
    console.log(`root: ${root}\nfiles: ${count}   (one-off rg walk: ${build.ms.toFixed(0)} ms)   runs/query: ${runs}\n`);

    const rows = [];
    for (const query of QUERIES) {
        const strategies = {
            'walk-per-query': () => walkPerQuery(rg, fzf, root, query),
            'cached-list': () => cachedList(fzf, list, query),
        };
        for (const [name, fn] of Object.entries(strategies)) {
            await fn(); // warm the OS file cache
            const samples = [];
            let hits = 0;
            for (let i = 0; i < runs; i++) {
                const r = await time(fn);
                samples.push(r.ms);
                hits = r.res.toString('utf8').split('\n').filter(Boolean).length;
            }
            const s = stats(samples);
            rows.push({ query, strategy: name, 'median ms': s.median.toFixed(1), 'p95 ms': s.p95.toFixed(1), 'min ms': s.min.toFixed(1), hits });
        }
    }
    console.table(rows);
}

main().catch((e) => { console.error(e); process.exit(1); });
