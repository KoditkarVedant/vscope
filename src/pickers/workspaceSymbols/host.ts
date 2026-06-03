import { getWorkspaceSymbols } from '../../finders/workspaceSymbols';
import type { WorkspaceSymbolItem } from '../../messages';
import type { PickerSource } from '../Picker';

export function createWorkspaceSymbolsPicker(
    workspaceRoot: string,
): PickerSource<WorkspaceSymbolItem> {
    return {
        id: 'workspaceSymbols',
        async *query(value, signal) {
            const items = await getWorkspaceSymbols(value, workspaceRoot, signal);
            if (signal.aborted) return;
            yield items;
        },
    };
}
