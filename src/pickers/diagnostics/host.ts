import { getDiagnostics } from '../../finders/diagnostics';
import type { DiagnosticItem } from '../../messages';
import type { PickerSource } from '../Picker';

export function createDiagnosticsPicker(workspaceRoot: string): PickerSource<DiagnosticItem> {
    return {
        id: 'diagnostics',
        load: () => Promise.resolve(getDiagnostics(workspaceRoot)),
    };
}
