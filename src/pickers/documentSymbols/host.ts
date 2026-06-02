import * as vscode from 'vscode';
import { getDocumentSymbols } from '../../finders/documentSymbols';
import type { DocumentSymbolItem } from '../../messages';
import type { PickerSource } from '../Picker';

export interface DocumentSymbolsContext {
    uri: vscode.Uri;
}

export function createDocumentSymbolsPicker(
    workspaceRoot: string,
): PickerSource<DocumentSymbolItem, DocumentSymbolsContext> {
    return {
        id: 'documentSymbols',
        load: (ctx, signal) => getDocumentSymbols(ctx.uri, workspaceRoot, signal),
    };
}
