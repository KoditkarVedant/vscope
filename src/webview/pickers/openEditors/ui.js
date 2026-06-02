// @ts-check
/// <reference lib="dom" />

import { fzyMatch } from '../../../algos/fzy';

/** @typedef {import('../index').PickerUI} PickerUI */

/**
 * Distribute haystack-space match positions onto displayed spans: file name and dir.
 * Haystack: the file path (workspace-relative).
 *
 * @param {number[]} positions
 * @param {string} file
 */
function splitFilePositions(positions, file) {
    if (!positions || !positions.length) return { name: [], dir: [] };
    const nameStart = file.lastIndexOf('/') + 1;
    const name = [];
    const dir  = [];
    for (const p of positions) {
        if (p < nameStart) {
            if (p < nameStart - 1) dir.push(p);
        } else {
            name.push(p - nameStart);
        }
    }
    return { name, dir };
}

/** @type {PickerUI} */
export const openEditorsUI = {
    id: 'openEditors',

    /**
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
            const r = fzyMatch(query, m.file);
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
        const split = splitFilePositions(positions?.[i] ?? [], m.file);

        // Status column: ● dirty, ◉ pinned, ▸ active. Plain space otherwise so columns align.
        const status = document.createElement('span');
        status.className = 'oe-status';
        let s = '';
        if (m.active) s += '▸';
        if (m.dirty)  s += '●';
        if (m.pinned) s += '◉';
        status.textContent = s || ' ';
        row.appendChild(status);

        const badge = document.createElement('span');
        badge.className = 'ext-badge';
        badge.textContent = helpers.extBadge(m.file);
        row.appendChild(badge);

        const name = document.createElement('span');
        name.className = 'file-name';
        name.innerHTML = helpers.highlightChars(helpers.basename(m.file), split.name);
        row.appendChild(name);

        const dir = helpers.dirPart(m.file);
        if (dir) {
            const d = document.createElement('span');
            d.className = 'file-dir';
            d.innerHTML = helpers.highlightChars(dir, split.dir);
            row.appendChild(d);
        }
    },
};
