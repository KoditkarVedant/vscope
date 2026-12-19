/**
 * Pass through batches from `source` until `max` items have been yielded, trimming
 * the last batch to fit. Returning from the loop closes `source`, which is what
 * kills the underlying ripgrep process (see streamLines' finally block).
 */
export async function* limitMatches<T>(
    source: AsyncIterable<T[]>,
    max: number
): AsyncGenerator<T[]> {
    if (max <= 0) return;
    let seen = 0;
    for await (const batch of source) {
        const room = max - seen;
        if (batch.length >= room) {
            if (room > 0) yield batch.slice(0, room);
            return;
        }
        seen += batch.length;
        yield batch;
    }
}
