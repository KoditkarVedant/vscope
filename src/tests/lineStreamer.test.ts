import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { streamLines } from '../finders/lineStreamer';

// Child that writes `lines` as UTF-8, deliberately splitting the byte stream in the
// middle of a multi-byte character with a pause between the two writes.
function splitWriter(lines: string[]): { cmd: string; args: string[] } {
    const script = `
        const buf = Buffer.from(${JSON.stringify(lines.join('\n') + '\n')}, 'utf8');
        const cut = buf.indexOf(0xc3) + 1; // second byte of the first 2-byte char
        process.stdout.write(buf.subarray(0, cut));
        setTimeout(() => process.stdout.write(buf.subarray(cut)), 50);
    `;
    return { cmd: process.execPath, args: ['-e', script] };
}

async function collect(opts: Parameters<typeof streamLines>[0]): Promise<string[]> {
    const out: string[] = [];
    for await (const chunk of streamLines(opts)) out.push(...chunk);
    return out;
}

describe('streamLines', () => {
    test('keeps multi-byte characters intact across stdout chunk boundaries', async () => {
        const lines = ['src/café/naïve.ts', 'docs/日本語.md', 'plain.txt'];
        const { cmd, args } = splitWriter(lines);
        const got = await collect({ cmd, args, cwd: process.cwd() });
        assert.deepEqual(got, lines);
    });

    test('rejects with the original ENOENT error when the binary does not exist', async () => {
        await assert.rejects(
            collect({ cmd: 'vscope-definitely-not-a-real-binary', args: [], cwd: process.cwd() }),
            (err: NodeJS.ErrnoException) => err.code === 'ENOENT'
        );
    });

    test('yields every line from an ordinary ASCII stream', async () => {
        const got = await collect({
            cmd: process.execPath,
            args: ['-e', 'for (let i = 0; i < 1000; i++) console.log("f" + i)'],
            cwd: process.cwd(),
        });
        assert.equal(got.length, 1000);
        assert.equal(got[999], 'f999');
    });
});
