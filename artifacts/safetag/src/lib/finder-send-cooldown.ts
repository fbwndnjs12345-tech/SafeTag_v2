export const FINDER_SEND_COOLDOWN_MS = 2000

export function activateFinderSendCooldown<TimerHandle>(
  onChange: (active: boolean) => void,
  schedule: (callback: () => void, delayMs: number) => TimerHandle,
): TimerHandle {
  onChange(true)
  return schedule(() => onChange(false), FINDER_SEND_COOLDOWN_MS)
}
