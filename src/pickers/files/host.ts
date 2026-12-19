import { fuzzyFiles } from '../../finders/fuzzyFiles';
import { getFileListCache } from '../../finders/fileListStore';
import type { PickerSource } from '../Picker';

export function createFilesPicker(workspaceRoot: string): PickerSource<string> {
    const cache = getFileListCache(workspaceRoot);
    return {
        id: 'files',
        browse: (signal) => cache.stream(signal),
        async *query(value, signal) {
            const input = await cache.buffer(signal);
            if (signal.aborted) return;
            yield input ? await fuzzyFiles(input, value, signal) : [];
        },
    };
}
