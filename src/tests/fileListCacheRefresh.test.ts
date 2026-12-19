import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { FileListCache, type ListSource } from '../finders/fileListCache';

const tick = () => new Promise<void>((r) => setImmediate(r));

async function until(cond: () => boolean, label: string): Promise<void> {
    for (let i = 0; i < 200; i++) {
        if (cond()) return;
        await tick();
    }
    throw new Error(`timed out waiting for: ${label}`);
}

/**
 * Each walk returns the current `files` and can be held open with `gate()` until
 * `release()`, so a test can observe the cache while a walk is in flight.
 */
function controllableSource() {
    const state = {
        files: ['a.ts'],
        walks: 0,
        fail: false,
        held: false,
        releaseFns: [] as Array<() => void>,
    };
    const source: ListSource = async function* (signal) {
        state.walks++;
        if (state.held) {
            await new Promise<void>((r) => {
                state.releaseFns.push(r);
                signal.addEventListener('abort', () => r(), { once: true });
            });
        }
        if (signal.aborted) return;
        if (state.fail) throw new Error('walk failed');
        yield [...state.files];
    };
    return {
        source,
        state,
        hold() { state.held = true; },
        release() { state.held = false; state.releaseFns.splice(0).forEach((r) => r()); },
    };
}

const sig = () => new AbortController().signal;
const text = async (cache: FileListCache) => (await cache.buffer(sig()))!.toString();

describe('FileListCache.refresh', () => {
    test('keeps serving the current list during a refresh, then swaps in the new one', async () => {
        const s = controllableSource();
        const cache = new FileListCache(s.source);
        assert.equal(await text(cache), 'a.ts\n');

        s.state.files = ['a.ts', 'b.ts'];
        s.hold();
        cache.refresh();
        assert.equal(cache.isRefreshing, true);
        // Mid-refresh: still the old list, answered immediately (no waiting on the walk).
        assert.equal(await text(cache), 'a.ts\n');
        assert.equal(cache.isReady, true);

        s.release();
        await until(() => !cache.isRefreshing, 'refresh to finish');
        assert.equal(await text(cache), 'a.ts\nb.ts\n');
        assert.equal(s.state.walks, 2);
    });

    test('requests during a running refresh fold into exactly one follow-up walk', async () => {
        const s = controllableSource();
        const cache = new FileListCache(s.source);
        await text(cache);

        s.hold();
        cache.refresh();
        cache.refresh();
        cache.refresh();
        s.state.files = ['late.ts'];
        s.release();
        await until(() => !cache.isRefreshing, 'refreshes to finish');

        assert.equal(s.state.walks, 3, 'first walk + running refresh + one follow-up');
        assert.equal(await text(cache), 'late.ts\n');
    });

    test('a failed refresh keeps the old list and reports the error', async () => {
        const errors: unknown[] = [];
        const s = controllableSource();
        const cache = new FileListCache(s.source, (e) => errors.push(e));
        await text(cache);

        s.state.fail = true;
        cache.refresh();
        await until(() => !cache.isRefreshing, 'refresh to finish');

        assert.equal(errors.length, 1);
        assert.equal(await text(cache), 'a.ts\n');
        assert.equal(cache.isReady, true);
    });

    test('invalidate() during a refresh discards it', async () => {
        const s = controllableSource();
        const cache = new FileListCache(s.source);
        await text(cache);

        s.hold();
        s.state.files = ['from-refresh.ts'];
        cache.refresh();
        cache.invalidate();
        assert.equal(cache.isRefreshing, false);

        s.state.files = ['after-invalidate.ts'];
        s.release();
        assert.equal(await text(cache), 'after-invalidate.ts\n');
        await tick();
        assert.equal(await text(cache), 'after-invalidate.ts\n', 'the stale refresh must not land later');
    });

    test('refresh before the first walk does nothing; the first use walks fresh', async () => {
        const s = controllableSource();
        const cache = new FileListCache(s.source);
        cache.refresh();
        await tick();
        assert.equal(s.state.walks, 0);
        assert.equal(await text(cache), 'a.ts\n');
        assert.equal(s.state.walks, 1);
    });

    test('refresh during the first walk runs once that walk completes', async () => {
        const s = controllableSource();
        const cache = new FileListCache(s.source);
        s.hold();
        const first = cache.buffer(sig());
        await tick();
        cache.refresh();
        s.state.files = ['a.ts', 'added-during-first-walk.ts'];
        s.release();

        assert.equal((await first)!.toString(), 'a.ts\nadded-during-first-walk.ts\n');
        await until(() => s.state.walks === 2 && !cache.isRefreshing, 'queued refresh');
        assert.equal(await text(cache), 'a.ts\nadded-during-first-walk.ts\n');
    });

    test('a stream started before a swap finishes on the list it started with', async () => {
        const big = Array.from({ length: 12_000 }, (_, i) => `f${i}.ts`);
        let walk = 0;
        const source: ListSource = async function* () {
            walk++;
            yield walk === 1 ? big : ['new.ts'];
        };
        const cache = new FileListCache(source);
        await cache.buffer(sig());

        const it = cache.stream(sig())[Symbol.asyncIterator]();
        const firstChunk = (await it.next()).value as string[];
        cache.refresh();
        await until(() => !cache.isRefreshing, 'refresh');

        const rest: string[] = [];
        for (let r = await it.next(); !r.done; r = await it.next()) rest.push(...r.value);
        assert.deepEqual([...firstChunk, ...rest], big);
        assert.equal(await text(cache), 'new.ts\n');
    });
});
