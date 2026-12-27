export function formatPhone(value: string): string {
  const trimmed = value.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return trimmed.startsWith('+') ? '+' : ''

  if (trimmed.startsWith('+') && !digits.startsWith('7')) return `+${digits}`

  const national = /^[78]/.test(digits) ? digits.slice(1) : digits
  let result = '+7'
  if (national.length > 0) result += ` (${national.slice(0, 3)}`
  if (national.length >= 3) result += ')'
  if (national.length > 3) result += ` ${national.slice(3, 6)}`
  if (national.length > 6) result += `-${national.slice(6, 8)}`
  if (national.length > 8) result += `-${national.slice(8, 10)}`
  if (national.length > 10) result += national.slice(10)
  return result
}

export function isValidPhone(value: string): boolean {
  if (!value) return true
  const digits = value.replace(/\D/g, '')
  if (!value.startsWith('+')) return false
  return digits.startsWith('7')
    ? digits.length === 11
    : digits.length >= 6 && digits.length <= 15
}
