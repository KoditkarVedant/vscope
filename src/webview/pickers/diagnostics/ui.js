// @ts-check
/// <reference lib="dom" />

import { fzyMatch } from '../../../algos/fzy';

/** @typedef {import('../index').PickerUI} PickerUI */

const SEV_LABEL  = ['E', 'W', 'I', 'H'];
const SEV_TITLE  = ['Error', 'Warning', 'Info', 'Hint'];
const SEV_CLASS  = ['sev-error', 'sev-warn', 'sev-info', 'sev-hint'];

/**
 * Distribute haystack-space match positions onto the displayed spans of a
 * diagnostics row: badge label (skipped), message text, and "file:line" loc.
 * Haystack layout: `${sevLabel} ${file}:${line}: ${message}`.
 *
 * @param {number[]} positions
 * @param {{ file: string, line: number, message: string, severity: number }} m
 */
function splitDiagPositions(positions, m) {
    if (!positions || !positions.length) return { msg: [], loc: [] };
    const sevPrefix = `${SEV_LABEL[m.severity]} `.length;       // "E "
    const locStr    = `${m.file}:${m.line}`;
    const locStart  = sevPrefix;
    const locEnd    = sevPrefix + locStr.length;
    const msgStart  = locEnd + 2; // ": "

    const msg = [];
    const loc = [];
    for (const p of positions) {
        if (p >= locStart && p < locEnd) {
            loc.push(p - locStart);
        } else if (p >= msgStart) {
            msg.push(p - msgStart);
        }
    }
    return { msg, loc };
}

/** @type {PickerUI} */
export const diagnosticsUI = {
    id: 'diagnostics',

    /**
     * In-webview filter over the diagnostics snapshot. Same prefix-narrowing
     * fast path as references.
     *
     * @param {string} query
     * @param {any[]} all
     * @param {{ query: string, items: any[] }} prev
     * @returns {{ items: any[], positions: number[][], query: string }}
     */
    filter(query, all, prev) {
        if (!query) {
            return { items: all.slice(), positions: [], query: '' };
        }
        const extending = prev.query && query.toLowerCase().startsWith(prev.query.toLowerCase());
        const source = extending ? prev.items : all;
        const scored = [];
        for (const m of source) {
            const hay = `${SEV_LABEL[m.severity]} ${m.file}:${m.line}: ${m.message}`;
            const r = fzyMatch(query, hay);
            if (r.matched) scored.push({ m, score: r.score, positions: r.positions });
        }
        scored.sort((a, b) => b.score - a.score);
        return {
            items: scored.map((s) => s.m),
            positions: scored.map((s) => s.positions),
            query,
        };
    },

    buildRow(row, i, ctx) {
        const { items, helpers } = ctx;
        const positions = /** @type {number[][] | null} */ (ctx.meta);
        const m = items[i];
        const split = splitDiagPositions(positions?.[i] ?? [], m);

        const badge = document.createElement('span');
        badge.className = `sev-badge ${SEV_CLASS[m.severity]}`;
        badge.textContent = SEV_LABEL[m.severity];
        badge.title = SEV_TITLE[m.severity];
        row.appendChild(badge);

        const message = document.createElement('span');
        message.className = 'diag-msg';
        message.innerHTML = helpers.highlightChars(m.message, split.msg);
        row.appendChild(message);

        const loc = document.createElement('span');
        loc.className = 'grep-loc';
        loc.innerHTML = helpers.highlightChars(`${helpers.basename(m.file)}:${m.line}`, split.loc);
        row.appendChild(loc);

        const dir = helpers.dirPart(m.file);
        if (dir) {
            const d = document.createElement('span');
            d.className = 'file-dir';
            d.textContent = dir;
            row.appendChild(d);
        }
    },
};
