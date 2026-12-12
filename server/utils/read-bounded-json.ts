import type { H3Event } from 'h3'

export async function readBoundedBytes(
  event: H3Event,
  maxBytes: number,
): Promise<Buffer> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of event.node.req) {
    if (!Buffer.isBuffer(chunk))
      throw createError({ statusCode: 400, message: 'Invalid body' })
    size += chunk.length
    if (size > maxBytes)
      throw createError({ statusCode: 413, message: 'Body too large' })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
export async function readBoundedJson(
  event: H3Event,
  maxBytes: number,
): Promise<unknown> {
  if (
    !getRequestHeader(event, 'content-type')
      ?.toLowerCase()
      .startsWith('application/json')
  )
    throw createError({ statusCode: 415, message: 'Unsupported media type' })
  const bytes = await readBoundedBytes(event, maxBytes)
  try {
    return JSON.parse(bytes.toString('utf8')) as unknown
  } catch {
    throw createError({ statusCode: 400, message: 'Invalid JSON' })
  }
}
