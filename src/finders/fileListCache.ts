/**
 * In-memory workspace file list, shared by browsing and fuzzy filtering.
 *
 * Walking the workspace is the expensive part of Find Files, so it happens once
 * and the result is reused: `stream()` replays it to the webview and `buffer()`
 * hands fzf a ready-to-pipe newline-joined list. The walk runs detached from any
 * single request, so aborting a keystroke's query never throws the walk away.
 *
 * No `vscode` imports here so the class stays unit-testable under node:test.
 */

export type ListSource = (signal: AbortSignal) => AsyncIterable<string[]>;

const FIRST_CHUNK = 200;

export class FileListCache {
    private _list: string[] = [];
    private _buffer: Buffer | null = null;
    private _done = false;
    private _loading = false;
    private _ctrl: AbortController | null = null;
    private _gen = 0;
    private _waiters = new Set<() => void>();
    private _refreshCtrl: AbortController | null = null;
    private _refreshQueued = false;

    constructor(
        private readonly _source: ListSource,
        private readonly _onError: (err: unknown) => void = () => {}
    ) {}

    /** Drop the cached list; the next `stream()` / `buffer()` walks again. */
    invalidate(): void {
        this._ctrl?.abort();
        this._ctrl = null;
        this._refreshCtrl?.abort();
        this._refreshCtrl = null;
        this._refreshQueued = false;
        this._gen++;
        this._list = [];
        this._buffer = null;
        this._done = false;
        this._loading = false;
        this._wake();
    }

    dispose(): void {
        this.invalidate();
    }

    get isReady(): boolean {
        return this._done;
    }

    /** True while a background refresh walk is running. */
    get isRefreshing(): boolean {
        return this._refreshCtrl !== null;
    }

    /**
     * The workspace changed: re-walk in the background while still serving the
     * current list, then swap the new one in (stale-while-revalidate). Requests made
     * during a running refresh are folded into one follow-up walk, since the running
     * walk may already have passed the changed paths. Before the first walk has
     * finished there is nothing stale to serve, so the refresh runs after it.
     */
    refresh(): void {
        if (this._refreshCtrl || this._loading) {
            this._refreshQueued = true;
            return;
        }
        if (!this._done) return; // never loaded: the first use walks fresh anyway
        this._startRefresh();
    }

    /**
     * Yield the list in chunks. If the walk is still running, keeps following it
     * until it finishes. Ends early if the cache is invalidated or `signal` aborts.
     */
    async *stream(signal: AbortSignal): AsyncGenerator<string[]> {
        this._ensureLoading();
        const gen = this._gen;
        // Hold this stream's own reference: the first walk grows this same array, and a
        // background refresh swaps in a new one, which must not shift a reader mid-way.
        const list = this._list;
        let i = 0;
        while (!signal.aborted && gen === this._gen) {
            if (i < list.length) {
                const size = i === 0 ? FIRST_CHUNK : i < 10_000 ? 5_000 : 20_000;
                const chunk = list.slice(i, i + size);
                i += chunk.length;
                yield chunk;
                // Let the event loop drain (keystrokes, other messages) between chunks.
                await new Promise<void>((r) => setImmediate(r));
                continue;
            }
            if (!this._loading) return;
            await this._wait(signal);
        }
    }

    /**
     * The whole list as one newline-terminated buffer, waiting for the walk if
     * needed. Resolves to `null` when aborted or when the walk failed.
     */
    async buffer(signal: AbortSignal): Promise<Buffer | null> {
        this._ensureLoading();
        const gen = this._gen;
        while (!signal.aborted) {
            if (gen !== this._gen) return this.buffer(signal);
            if (this._done) {
                this._buffer ??= Buffer.from(this._list.length ? this._list.join('\n') + '\n' : '', 'utf8');
                return this._buffer;
            }
            if (!this._loading) return null;
            await this._wait(signal);
        }
        return null;
    }

    // ── Private ───────────────────────────────────────────────────────────────

    private _ensureLoading(): void {
        if (this._done || this._loading) return;
        // Not loading and not done: first use, or the last walk failed. Start clean.
        this._list = [];
        this._buffer = null;
        this._loading = true;

        const ctrl = new AbortController();
        this._ctrl = ctrl;
        const gen = this._gen;

        void (async () => {
            let ok = false;
            try {
                for await (const chunk of this._source(ctrl.signal)) {
                    if (gen !== this._gen) return;
                    for (let k = 0; k < chunk.length; k++) this._list.push(chunk[k]);
                    this._wake();
                }
                ok = true;
            } catch (err) {
                if (gen === this._gen) this._onError(err);
            } finally {
                if (gen === this._gen) {
                    this._done = ok;
                    this._loading = false;
                    this._wake();
                    // Changes seen during the first walk may have been missed by it.
                    if (this._refreshQueued) {
                        this._refreshQueued = false;
                        if (ok) this._startRefresh();
                    }
                }
            }
        })();
    }

    private _startRefresh(): void {
        const ctrl = new AbortController();
        this._refreshCtrl = ctrl;
        const gen = this._gen;

        void (async () => {
            const next: string[] = [];
            let ok = false;
            try {
                for await (const chunk of this._source(ctrl.signal)) {
                    if (ctrl.signal.aborted) return;
                    for (let k = 0; k < chunk.length; k++) next.push(chunk[k]);
                }
                ok = !ctrl.signal.aborted;
            } catch (err) {
                if (gen === this._gen) this._onError(err); // keep serving the old list
            } finally {
                // Superseded by invalidate(): leave the newer state alone.
                if (gen === this._gen && this._refreshCtrl === ctrl) {
                    this._refreshCtrl = null;
                    if (ok) {
                        this._list = next;
                        this._buffer = null;
                    }
                    if (this._refreshQueued) {
                        this._refreshQueued = false;
                        this._startRefresh();
                    }
                }
            }
        })();
    }

    private _wake(): void {
        const waiters = [...this._waiters];
        this._waiters.clear();
        for (const w of waiters) w();
    }

    private _wait(signal: AbortSignal): Promise<void> {
        return new Promise<void>((resolve) => {
            const done = () => {
                signal.removeEventListener('abort', done);
                this._waiters.delete(done);
                resolve();
            };
            signal.addEventListener('abort', done, { once: true });
            this._waiters.add(done);
        });
    }
}
