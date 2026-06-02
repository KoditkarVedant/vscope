import { getOpenEditors } from '../../finders/openEditors';
import type { OpenEditorItem } from '../../messages';
import type { PickerSource } from '../Picker';

export function createOpenEditorsPicker(workspaceRoot: string): PickerSource<OpenEditorItem> {
    return {
        id: 'openEditors',
        load: () => Promise.resolve(getOpenEditors(workspaceRoot)),
    };
}
