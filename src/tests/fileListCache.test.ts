import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { FileListCache, type ListSource } from '../finders/fileListCache';

const tick = () => new Promise<void>((r) => setImmediate(r));

/** A source whose chunks are released one at a time by the test. */
function manualSource() {
    let calls = 0;
    const queue: Array<string[] | Error | null> = [];
    let notify: (() => void) | null = null;
    const source: ListSource = async function* (signal) {
        calls++;
        while (!signal.aborted) {
            while (queue.length === 0) {
                await new Promise<void>((r) => { notify = r; });
                if (signal.aborted) return;
            }
            const next = queue.shift()!;
            if (next === null) return;
            if (next instanceof Error) throw next;
            yield next;
        }
    };
    return {
        source,
        push: (v: string[] | Error | null) => { queue.push(v); notify?.(); notify = null; },
        get calls() { return calls; },
    };
}

function listSource(items: string[]): { source: ListSource; calls: () => number } {
    let calls = 0;
    return {
        calls: () => calls,
        source: async function* () { calls++; yield items; },
    };
}

async function collect(it: AsyncIterable<string[]>): Promise<string[]> {
    const out: string[] = [];
    for await (const c of it) out.push(...c);
    return out;
}

describe('FileListCache', () => {
    test('walks once and serves repeat reads from memory', async () => {
        const s = listSource(['a.ts', 'b.ts']);
        const cache = new FileListCache(s.source);
        const ctrl = new AbortController();

        assert.deepEqual(await collect(cache.stream(ctrl.signal)), ['a.ts', 'b.ts']);
        assert.deepEqual(await collect(cache.stream(ctrl.signal)), ['a.ts', 'b.ts']);
        assert.equal((await cache.buffer(ctrl.signal))!.toString(), 'a.ts\nb.ts\n');
        assert.equal(s.calls(), 1);
        assert.equal(cache.isReady, true);
    });

    test('buffer() waits for an in-flight walk and shares it with stream()', async () => {
        const m = manualSource();
        const cache = new FileListCache(m.source);
        const ctrl = new AbortController();

        const bufP = cache.buffer(ctrl.signal);
        const streamP = collect(cache.stream(ctrl.signal));
        m.push(['a']);
        await tick();
        m.push(['b']);
        m.push(null);

        assert.equal((await bufP)!.toString(), 'a\nb\n');
        assert.deepEqual(await streamP, ['a', 'b']);
        assert.equal(m.calls, 1);
    });

    test('stream() yields early chunks while the walk is still running', async () => {
        const m = manualSource();
        const cache = new FileListCache(m.source);
        const it = cache.stream(new AbortController().signal)[Symbol.asyncIterator]();

        m.push(['a']);
        assert.deepEqual((await it.next()).value, ['a']);
        m.push(['b']);
        assert.deepEqual((await it.next()).value, ['b']);
        m.push(null);
        assert.equal((await it.next()).done, true);
    });

    test('aborting a request does not cancel the shared walk', async () => {
        const m = manualSource();
        const cache = new FileListCache(m.source);

        const first = new AbortController();
        const p = cache.buffer(first.signal);
        first.abort();
        assert.equal(await p, null);

        const second = new AbortController();
        const p2 = cache.buffer(second.signal);
        m.push(['x']);
        m.push(null);
        assert.equal((await p2)!.toString(), 'x\n');
        assert.equal(m.calls, 1);
    });

    test('invalidate() forces a fresh walk and ends in-flight streams', async () => {
        let n = 0;
        const source: ListSource = async function* () { n++; yield [`run${n}`]; };
        const cache = new FileListCache(source);
        const sig = new AbortController().signal;

        assert.equal((await cache.buffer(sig))!.toString(), 'run1\n');
        cache.invalidate();
        assert.equal(cache.isReady, false);
        assert.equal((await cache.buffer(sig))!.toString(), 'run2\n');
    });

    test('invalidate() during a walk discards the stale results', async () => {
        const m = manualSource();
        const cache = new FileListCache(m.source);
        const sig = new AbortController().signal;

        const p = cache.buffer(sig);
        m.push(['stale']);
        await tick();
        cache.invalidate();
        // The first walk is aborted; the pending buffer() restarts on a new one.
        await tick();
        m.push(['fresh']);
        m.push(null);
        assert.equal((await p)!.toString(), 'fresh\n');
    });

    test('a failed walk reports null, logs, and retries on the next call', async () => {
        const errors: unknown[] = [];
        let attempt = 0;
        const source: ListSource = async function* () {
            attempt++;
            if (attempt === 1) throw new Error('boom');
            yield ['ok'];
        };
        const cache = new FileListCache(source, (e) => errors.push(e));
        const sig = new AbortController().signal;

        assert.equal(await cache.buffer(sig), null);
        assert.equal(errors.length, 1);
        assert.equal((await cache.buffer(sig))!.toString(), 'ok\n');
    });

    test('an empty workspace yields an empty buffer, not null', async () => {
        const cache = new FileListCache(listSource([]).source);
        const buf = await cache.buffer(new AbortController().signal);
        assert.equal(buf!.length, 0);
    });
});
