import type { GrepMatch } from '../messages';

/**
 * Parse a single line of ripgrep's `--json` output into a `GrepMatch`. Returns
 * `null` for non-match events (begin/end/summary) and for malformed input.
 *
 * Ripgrep reports byte offsets, but JS strings (and Shiki tokens) index by UTF-16
 * code units — convert so multi-byte chars before/inside the match don't shift
 * the highlight.
 */
export function parseRgLine(raw: string): GrepMatch | null {
    try {
        const obj = JSON.parse(raw);
        if (obj.type !== 'match') return null;
        const text      = obj.data.lines.text.replace(/[\r\n]+$/, '');
        const sm        = obj.data.submatches[0];
        const byteStart = sm?.start ?? 0;
        const byteEnd   = sm?.end   ?? byteStart;
        const charStart = byteOffsetToCharIndex(text, byteStart);
        const charEnd   = byteOffsetToCharIndex(text, byteEnd);
        return {
            file: obj.data.path.text.replace(/\\/g, '/'),
            line: obj.data.line_number,
            col: charStart + 1,
            length: charEnd - charStart,
            text: trimAroundMatch(text, charStart, charEnd),
        };
    } catch {
        return null;
    }
}

/** Lines longer than this are shortened for display (minified bundles, lockfiles, data dumps). */
export const MAX_DISPLAY_CHARS = 400;
const CONTEXT_BEFORE = 100;

/**
 * Shorten a very long line to a window that keeps the match visible, marking cut
 * ends with an ellipsis. Only the display text changes: `col` and `length` on the
 * match stay exact, so jumping to the match and the preview are unaffected.
 * (ripgrep's --max-columns can't do this for us: it is ignored with --json.)
 */
export function trimAroundMatch(text: string, charStart: number, charEnd: number): string {
    if (text.length <= MAX_DISPLAY_CHARS) return text;
    const start = Math.max(0, Math.min(charStart - CONTEXT_BEFORE, text.length - MAX_DISPLAY_CHARS));
    const end   = Math.min(text.length, Math.max(start + MAX_DISPLAY_CHARS, charEnd));
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
}

function byteOffsetToCharIndex(s: string, byteOffset: number): number {
    if (byteOffset === 0) return 0;
    if (Buffer.byteLength(s, 'utf8') === s.length) return byteOffset; // ASCII fast path
    return Buffer.from(s, 'utf8').slice(0, byteOffset).toString('utf8').length;
}
