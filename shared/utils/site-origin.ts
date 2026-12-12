export function siteOrigin(value: string): string | null {
  try {
    const url = new URL(value)
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.origin !== value ||
      url.username ||
      url.password
    )
      return null
    return url.origin
  } catch {
    return null
  }
}
export function canonicalUrl(origin: string, path: string): string | null {
  const valid = siteOrigin(origin)
  if (!valid || !path.startsWith('/') || path.startsWith('//')) return null
  return `${valid}${path}`
}
