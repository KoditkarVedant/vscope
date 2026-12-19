// No vscode import: this decides what "grep word under cursor" searches for, and is unit-tested.

/** Escape regex metacharacters so ripgrep matches `s` literally. */
export function escapeRegex(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The live-grep query for the current editor state: a single-line selection wins,
 * then the word under the cursor. Returns undefined when there is neither, so the
 * caller opens plain Live Grep. The result is regex-escaped because live grep
 * treats its input as a regex.
 */
export function grepQueryFrom(selection: string, word: string | undefined): string | undefined {
    if (selection && !/[\r\n]/.test(selection)) return escapeRegex(selection);
    if (word) return escapeRegex(word);
    return undefined;
}
