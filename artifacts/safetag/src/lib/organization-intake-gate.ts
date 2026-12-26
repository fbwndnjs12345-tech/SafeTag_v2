export function getOrganizationIntakeGateState(readOnly: boolean) {
  return { disabled: readOnly, showNotice: readOnly }
}
