export function actionToLocalInputValue(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function localInputToActionIso(value: string): string {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

export function validateActionInterval(startLocal: string, endLocal: string): boolean {
  const start = new Date(localInputToActionIso(startLocal)).getTime()
  const end = new Date(localInputToActionIso(endLocal)).getTime()
  return end >= start
}