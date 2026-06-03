// @ts-check
/// <reference lib="dom" />

import { fzyMatch } from '../../../algos/fzy';

/** @typedef {import('../index').PickerUI} PickerUI */

// VS Code SymbolKind values are 0-25. Map each to a short label and color class.
// Anything outside the table falls through to a neutral badge.
const KIND_LABEL = [
    'fil', 'mod', 'ns',  'pkg', 'cls', 'mth', 'prp', 'fld',
    'ctr', 'enm', 'int', 'fn',  'var', 'cst', 'str', 'num',
    'bln', 'arr', 'obj', 'key', 'nul', 'em',  'str', 'evt',
    'op',  'tp',
];
const KIND_TITLE = [
    'File', 'Module', 'Namespace', 'Package', 'Class', 'Method', 'Property', 'Field',
    'Constructor', 'Enum', 'Interface', 'Function', 'Variable', 'Constant', 'String', 'Number',
    'Boolean', 'Array', 'Object', 'Key', 'Null', 'EnumMember', 'Struct', 'Event',
    'Operator', 'TypeParameter',
];
// Class buckets — groups of related kinds share a color.
const KIND_CLASS = [
    'sym-mod', 'sym-mod', 'sym-mod', 'sym-mod', 'sym-cls', 'sym-fn',  'sym-prop','sym-prop',
    'sym-fn',  'sym-cls', 'sym-cls', 'sym-fn',  'sym-var', 'sym-var', 'sym-var', 'sym-var',
    'sym-var', 'sym-var', 'sym-var', 'sym-prop','sym-var', 'sym-prop','sym-cls', 'sym-fn',
    'sym-fn',  'sym-cls',
];

const INDENT_CH = '  ';

/** @type {PickerUI} */
export const documentSymbolsUI = {
    id: 'documentSymbols',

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
            // Match against name + container so users can find "Foo.bar" by typing either.
            const hay = m.container ? `${m.container}›${m.name}` : m.name;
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

        // When filtering, positions are relative to "container›name". Split.
        const containerLen = m.container ? m.container.length + 1 : 0; // +1 for ›
        const namePos = [];
        const contPos = [];
        for (const p of positions?.[i] ?? []) {
            if (p < containerLen - 1) contPos.push(p);
            else if (p >= containerLen) namePos.push(p - containerLen);
        }

        const kind = (m.kind >= 0 && m.kind < KIND_LABEL.length) ? m.kind : -1;
        const badge = document.createElement('span');
        badge.className = `sym-badge ${kind >= 0 ? KIND_CLASS[kind] : ''}`;
        badge.textContent = kind >= 0 ? KIND_LABEL[kind] : '·';
        badge.title = kind >= 0 ? KIND_TITLE[kind] : '';
        row.appendChild(badge);

        // Indent for hierarchy — only when no query, so filtered ordering reads cleanly.
        if (!ctx.query && m.depth > 0) {
            const indent = document.createElement('span');
            indent.className = 'sym-indent';
            indent.textContent = INDENT_CH.repeat(m.depth);
            row.appendChild(indent);
        }

        const name = document.createElement('span');
        name.className = 'sym-name';
        name.innerHTML = helpers.highlightChars(m.name, namePos);
        row.appendChild(name);

        if (m.container) {
            const cont = document.createElement('span');
            cont.className = 'sym-container';
            cont.innerHTML = helpers.highlightChars(m.container, contPos);
            row.appendChild(cont);
        }
    },
};
