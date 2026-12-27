import { z } from 'zod'
import { formatPhone, isValidPhone } from '../phone'

const services = {
  telegram: { host: 't.me', pattern: /^[A-Za-z0-9_]{5,32}$/ },
  vk: { host: 'vk.com', pattern: /^[A-Za-z0-9_.-]{1,100}$/ },
  max: { host: 'max.ru', pattern: /^[A-Za-z0-9_-]{1,200}$/ },
  instagram: { host: 'instagram.com', pattern: /^[A-Za-z0-9_.]{1,30}$/ },
} as const

function contact(service: keyof typeof services) {
  const { host, pattern } = services[service]
  return z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (!value) return ''
      let identifier = value.replace(/^@/, '')
      let outputHost: string = host
      if (/^https?:\/\//i.test(value)) {
        try {
          const url = new URL(value)
          if (
            url.protocol !== 'https:' ||
            ![
              host,
              `www.${host}`,
              ...(service === 'vk' ? ['vk.ru', 'www.vk.ru'] : []),
            ].includes(url.hostname) ||
            url.username ||
            url.password ||
            url.port ||
            ((url.search || url.hash) &&
              service !== 'vk' &&
              service !== 'instagram')
          )
            throw new Error('Invalid URL')
          if (service === 'vk' && ['vk.ru', 'www.vk.ru'].includes(url.hostname))
            outputHost = 'vk.ru'
          identifier = url.pathname.replace(/^\/+|\/+$/g, '')
          if (service === 'max') {
            if (!identifier.startsWith('u/')) throw new Error('Invalid MAX URL')
            identifier = identifier.slice(2)
          }
        } catch {
          ctx.addIssue({
            code: 'custom',
            message: 'Укажите ссылку на аккаунт или его идентификатор.',
          })
          return z.NEVER
        }
      }
      if (!pattern.test(identifier)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Укажите корректную ссылку или идентификатор аккаунта.',
        })
        return z.NEVER
      }
      return `https://${outputHost}/${service === 'max' ? 'u/' : ''}${identifier}`
    })
}

export const settingsSchema = z
  .object({
    fullName: z.string().max(200, 'Не более 200 символов.'),
    slogan: z.string().max(200, 'Не более 200 символов.'),
    biography: z.string().max(10000, 'Не более 10000 символов.'),
    phone: z
      .string()
      .regex(/^\+?[0-9 ()-]*$/, 'Укажите номер телефона в допустимом формате.')
      .transform(formatPhone)
      .refine(isValidPhone, 'Укажите полный номер телефона.'),
    telegram: contact('telegram'),
    vk: contact('vk'),
    max: contact('max'),
    instagram: contact('instagram'),
    photoId: z.uuid().nullable(),
    seoTitle: z.string().max(200, 'Не более 200 символов.'),
    seoDescription: z.string().max(500, 'Не более 500 символов.'),
  })
  .strict()
