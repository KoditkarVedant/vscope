// @ts-check
/// <reference lib="dom" />

/** @typedef {import('../index').PickerUI} PickerUI */

// Symbol kind labels — kept in sync with documentSymbols/ui.js.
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
const KIND_CLASS = [
    'sym-mod', 'sym-mod', 'sym-mod', 'sym-mod', 'sym-cls', 'sym-fn',  'sym-prop','sym-prop',
    'sym-fn',  'sym-cls', 'sym-cls', 'sym-fn',  'sym-var', 'sym-var', 'sym-var', 'sym-var',
    'sym-var', 'sym-var', 'sym-var', 'sym-prop','sym-var', 'sym-prop','sym-cls', 'sym-fn',
    'sym-fn',  'sym-cls',
];

/** @type {PickerUI} */
export const workspaceSymbolsUI = {
    id: 'workspaceSymbols',

    // No `filter` — the language server already ranked results for the typed query, and
    // a new query produces a new server call rather than a webview-side re-filter.

    buildRow(row, i, ctx) {
        const { items, helpers, query } = ctx;
        const m = items[i];

        const kind = (m.kind >= 0 && m.kind < KIND_LABEL.length) ? m.kind : -1;
        const badge = document.createElement('span');
        badge.className = `sym-badge ${kind >= 0 ? KIND_CLASS[kind] : ''}`;
        badge.textContent = kind >= 0 ? KIND_LABEL[kind] : '·';
        badge.title = kind >= 0 ? KIND_TITLE[kind] : '';
        row.appendChild(badge);

        const name = document.createElement('span');
        name.className = 'sym-name';
        name.innerHTML = helpers.highlightSubstring(m.name, query);
        row.appendChild(name);

        if (m.container) {
            const cont = document.createElement('span');
            cont.className = 'sym-container';
            cont.textContent = m.container;
            row.appendChild(cont);
        }

        const loc = document.createElement('span');
        loc.className = 'grep-loc ws-loc';
        loc.textContent = `${m.file}:${m.line}`;
        row.appendChild(loc);
    },
};
