export type AdminUndoAction={message:string;undo:()=>Promise<void>}
export function showAdminUndo(action:AdminUndoAction){window.dispatchEvent(new CustomEvent<AdminUndoAction>("safetag:admin-undo",{detail:action}))}
