import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHighlighterCore } from '@shikijs/core';
import { createOnigurumaEngine } from '@shikijs/engine-oniguruma';
import getWasm from '@shikijs/engine-oniguruma/wasm-inlined';
import darkPlus from '@shikijs/themes/dark-plus';
import { registrationFor } from '../shikiLangs';
import extToLang from '../ext-to-lang.json';

describe('registrationFor', () => {
    test('resolves every language that ext-to-lang.json can produce (except plaintext)', () => {
        const langs = new Set(Object.values(extToLang as Record<string, string>));
        const missing = [...langs].filter((l) => l !== 'plaintext' && !registrationFor(l));
        assert.deepEqual(missing, []);
    });

    test('resolves aliases to the same grammars as the primary name', () => {
        assert.equal(registrationFor('ts'), registrationFor('typescript'));
    });

    test('returns undefined for unknown languages and plaintext', () => {
        assert.equal(registrationFor('plaintext'), undefined);
        assert.equal(registrationFor('definitely-not-a-language'), undefined);
    });

    test('lists dependencies before the primary language', () => {
        const reg = registrationFor('vue')!;
        assert.ok(reg.length > 1);
        assert.equal(reg[reg.length - 1].name, 'vue');
    });
});

describe('lazy grammar loading', () => {
    test('a highlighter created with no grammars highlights after loadLanguage', async () => {
        const hl = await createHighlighterCore({ themes: [darkPlus], langs: [], engine: createOnigurumaEngine(getWasm) });
        assert.deepEqual(hl.getLoadedLanguages().filter((l) => l === 'typescript'), []);

        await hl.loadLanguage(...registrationFor('typescript')!);
        const { tokens } = hl.codeToTokens('const x: number = 1;', { lang: 'typescript', theme: 'dark-plus' });
        assert.ok(tokens[0].length > 1, 'expected multiple highlighted tokens');
        assert.ok(tokens[0].some((t) => t.color), 'expected tokens to carry theme colors');
    });

    test('embedded-language grammars load with their host (vue pulls in html/css/js)', async () => {
        const hl = await createHighlighterCore({ themes: [darkPlus], langs: [], engine: createOnigurumaEngine(getWasm) });
        await hl.loadLanguage(...registrationFor('vue')!);
        const loaded = hl.getLoadedLanguages();
        for (const dep of ['vue', 'html', 'css', 'javascript']) assert.ok(loaded.includes(dep), `${dep} should be loaded`);
    });
});
