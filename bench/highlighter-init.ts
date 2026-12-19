// Times what the first preview pays for: creating the shiki highlighter, registering
// a grammar, and the first highlight. Compares registering every bundled grammar up
// front (the old behavior) with registering only what a file needs.
//
//   npm run bench:highlighter
import { createHighlighterCore } from '@shikijs/core';
import { createOnigurumaEngine } from '@shikijs/engine-oniguruma';
import getWasm from '@shikijs/engine-oniguruma/wasm-inlined';
import darkPlus from '@shikijs/themes/dark-plus';
import lightPlus from '@shikijs/themes/light-plus';
import { BUNDLED_LANGS, registrationFor } from '../src/shikiLangs';

const ms = (t: bigint) => (Number(process.hrtime.bigint() - t) / 1e6).toFixed(0).padStart(5) + ' ms';
const sample = 'export function add(a: number, b: number) {\n  return a + b;\n}\n'.repeat(100);

async function eager() {
    let t = process.hrtime.bigint();
    const hl = await createHighlighterCore({ themes: [darkPlus, lightPlus], langs: BUNDLED_LANGS, engine: createOnigurumaEngine(getWasm) });
    console.log(`  create highlighter, all ${BUNDLED_LANGS.flat().length} grammars`, ms(t));
    t = process.hrtime.bigint();
    hl.codeToTokensBase(sample, { lang: 'typescript', theme: 'dark-plus' });
    console.log('  first highlight (typescript)            ', ms(t));
}

async function lazy() {
    let t = process.hrtime.bigint();
    const hl = await createHighlighterCore({ themes: [darkPlus, lightPlus], langs: [], engine: createOnigurumaEngine(getWasm) });
    console.log('  create highlighter, themes only         ', ms(t));
    t = process.hrtime.bigint();
    await hl.loadLanguage(...registrationFor('typescript')!);
    console.log('  load typescript grammar                 ', ms(t));
    t = process.hrtime.bigint();
    hl.codeToTokensBase(sample, { lang: 'typescript', theme: 'dark-plus' });
    console.log('  first highlight (typescript)            ', ms(t));
}

async function main() {
    // Each mode runs in its own process (`--mode`) so one doesn't warm the other.
    const mode = process.argv[process.argv.indexOf('--mode') + 1];
    if (mode === 'eager') { console.log('eager (before):'); await eager(); }
    else if (mode === 'lazy') { console.log('lazy (after):'); await lazy(); }
    else { console.error('usage: --mode eager|lazy'); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
