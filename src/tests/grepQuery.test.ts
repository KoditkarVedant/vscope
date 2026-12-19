import { test, describe } from 'node:test';
import { strict as assert } from 'node:assert';
import { escapeRegex, grepQueryFrom } from '../grepQuery';

describe('escapeRegex', () => {
    test('leaves identifiers alone', () => {
        assert.equal(escapeRegex('getRgPath'), 'getRgPath');
        assert.equal(escapeRegex('snake_case_42'), 'snake_case_42');
    });

    test('escapes every regex metacharacter', () => {
        assert.equal(
            escapeRegex('a.b*c+d?e^f$g{h}i(j)k|l[m]n\\o'),
            'a\\.b\\*c\\+d\\?e\\^f\\$g\\{h\\}i\\(j\\)k\\|l\\[m\\]n\\\\o'
        );
    });

    test('escaped output matches the original text literally', () => {
        const s = 'foo.bar(baz[0]) + $x';
        assert.ok(new RegExp(escapeRegex(s)).test(`prefix ${s} suffix`));
        assert.ok(!new RegExp(escapeRegex('a.b')).test('axb'));
    });
});

describe('grepQueryFrom', () => {
    test('prefers a single-line selection over the word under the cursor', () => {
        assert.equal(grepQueryFrom('foo.bar', 'foo'), 'foo\\.bar');
    });

    test('falls back to the word when the selection spans lines', () => {
        assert.equal(grepQueryFrom('line one\nline two', 'word'), 'word');
        assert.equal(grepQueryFrom('a\r\nb', 'word'), 'word');
    });

    test('uses the word when nothing is selected', () => {
        assert.equal(grepQueryFrom('', 'activate'), 'activate');
    });

    test('returns undefined with neither, so plain Live Grep opens', () => {
        assert.equal(grepQueryFrom('', undefined), undefined);
        assert.equal(grepQueryFrom('multi\nline', undefined), undefined);
    });
});
