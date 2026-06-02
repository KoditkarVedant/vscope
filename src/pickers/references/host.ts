import * as vscode from 'vscode';
import { getLspLocations, type LspLocationsCommand } from '../../finders/references';
import type { GrepMatch } from '../../messages';
import type { PickerSource } from '../Picker';

export interface ReferencesContext {
    uri: vscode.Uri;
    position: vscode.Position;
    command?: LspLocationsCommand;
}

export function createReferencesPicker(workspaceRoot: string): PickerSource<GrepMatch, ReferencesContext> {
    return {
        id: 'references',
        load: (ctx, signal) =>
            getLspLocations(
                ctx.uri,
                ctx.position,
                ctx.command ?? 'vscode.executeReferenceProvider',
                workspaceRoot,
                signal,
            ),
    };
}
