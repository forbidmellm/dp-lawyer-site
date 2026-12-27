export function passwordPolicyError(value: string): string | null {
  let count = 0
  for (const character of value) if (character.length > 0) count++
  if (count < 12) return 'Пароль должен содержать не менее 12 символов.'
  if (new TextEncoder().encode(value).length > 72)
    return 'Пароль не должен превышать 72 байта UTF-8.'
  return null
}
