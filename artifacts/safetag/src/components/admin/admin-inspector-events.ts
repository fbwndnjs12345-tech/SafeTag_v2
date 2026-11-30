export type AdminInspectorTarget={kind:"user"|"item";id:string}
export function openAdminInspector(target:AdminInspectorTarget){window.dispatchEvent(new CustomEvent<AdminInspectorTarget>("safetag:admin-inspector",{detail:target}))}
