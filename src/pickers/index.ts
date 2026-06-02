import type { PickerSource } from './Picker';
import { createFilesPicker } from './files/host';
import { createGrepPicker } from './grep/host';
import { createReferencesPicker, type ReferencesContext } from './references/host';
import { createDiagnosticsPicker } from './diagnostics/host';
import { createOpenEditorsPicker } from './openEditors/host';
import type { DiagnosticItem, GrepMatch, OpenEditorItem } from '../messages';

export type { ReferencesContext };

export interface PickerRegistry {
    files:       PickerSource<string>;
    grep:        PickerSource<GrepMatch>;
    references:  PickerSource<GrepMatch, ReferencesContext>;
    diagnostics: PickerSource<DiagnosticItem>;
    openEditors: PickerSource<OpenEditorItem>;
}

export function createPickerRegistry(workspaceRoot: string): PickerRegistry {
    return {
        files:       createFilesPicker(workspaceRoot),
        grep:        createGrepPicker(workspaceRoot),
        references:  createReferencesPicker(workspaceRoot),
        diagnostics: createDiagnosticsPicker(workspaceRoot),
        openEditors: createOpenEditorsPicker(workspaceRoot),
    };
}
