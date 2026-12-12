import { z } from 'zod'
const allowedUrl = (hosts: string[]) =>
  z.union([
    z.literal(''),
    z.url().refine((value) => {
      const url = new URL(value)
      return (
        url.protocol === 'https:' &&
        hosts.some(
          (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
        ) &&
        !url.username &&
        !url.password
      )
    }),
  ])
export const settingsSchema = z
  .object({
    fullName: z.string().max(200),
    slogan: z.string().max(200),
    biography: z.string().max(10000),
    phone: z.union([z.literal(''), z.string().regex(/^\+?[0-9 ()-]{6,30}$/)]),
    telegram: allowedUrl(['t.me']),
    vk: allowedUrl(['vk.com']),
    photoId: z.uuid().nullable(),
    seoTitle: z.string().max(200),
    seoDescription: z.string().max(500),
  })
  .strict()
