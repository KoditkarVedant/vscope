import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { limitMatches } from '../finders/limitMatches';

async function* batches(...bs: number[][]): AsyncGenerator<number[]> {
    for (const b of bs) yield b;
}
async function collect<T>(it: AsyncIterable<T[]>): Promise<T[][]> {
    const out: T[][] = [];
    for await (const b of it) out.push(b);
    return out;
}

describe('limitMatches', () => {
    test('passes everything through when under the limit', async () => {
        assert.deepEqual(await collect(limitMatches(batches([1, 2], [3]), 10)), [[1, 2], [3]]);
    });

    test('trims the batch that crosses the limit and stops', async () => {
        assert.deepEqual(await collect(limitMatches(batches([1, 2, 3], [4, 5, 6], [7]), 5)), [[1, 2, 3], [4, 5]]);
    });

    test('stops exactly at a batch boundary', async () => {
        assert.deepEqual(await collect(limitMatches(batches([1, 2], [3, 4], [5]), 4)), [[1, 2], [3, 4]]);
    });

    test('closes the source once the limit is reached', async () => {
        let closed = false;
        async function* src(): AsyncGenerator<number[]> {
            try { yield [1, 2, 3]; yield [4, 5, 6]; yield [7, 8, 9]; }
            finally { closed = true; }
        }
        await collect(limitMatches(src(), 4));
        assert.equal(closed, true);
    });

    test('a limit of zero yields nothing', async () => {
        assert.deepEqual(await collect(limitMatches(batches([1]), 0)), []);
    });
});
