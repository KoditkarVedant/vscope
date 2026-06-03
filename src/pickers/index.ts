import type { PickerSource } from './Picker';
import { createFilesPicker } from './files/host';
import { createGrepPicker } from './grep/host';
import { createReferencesPicker, type ReferencesContext } from './references/host';
import { createDiagnosticsPicker } from './diagnostics/host';
import { createOpenEditorsPicker } from './openEditors/host';
import { createDocumentSymbolsPicker, type DocumentSymbolsContext } from './documentSymbols/host';
import { createWorkspaceSymbolsPicker } from './workspaceSymbols/host';
import type { DiagnosticItem, DocumentSymbolItem, GrepMatch, OpenEditorItem, WorkspaceSymbolItem } from '../messages';

export type { ReferencesContext, DocumentSymbolsContext };

export interface PickerRegistry {
    files:           PickerSource<string>;
    grep:            PickerSource<GrepMatch>;
    references:      PickerSource<GrepMatch, ReferencesContext>;
    diagnostics:     PickerSource<DiagnosticItem>;
    openEditors:     PickerSource<OpenEditorItem>;
    documentSymbols: PickerSource<DocumentSymbolItem, DocumentSymbolsContext>;
    workspaceSymbols: PickerSource<WorkspaceSymbolItem>;
}

export function createPickerRegistry(workspaceRoot: string): PickerRegistry {
    return {
        files:           createFilesPicker(workspaceRoot),
        grep:            createGrepPicker(workspaceRoot),
        references:      createReferencesPicker(workspaceRoot),
        diagnostics:     createDiagnosticsPicker(workspaceRoot),
        openEditors:     createOpenEditorsPicker(workspaceRoot),
        documentSymbols: createDocumentSymbolsPicker(workspaceRoot),
        workspaceSymbols: createWorkspaceSymbolsPicker(workspaceRoot),
    };
}
