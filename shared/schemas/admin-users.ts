import { z } from 'zod'
import { passwordPolicyError } from '../password-policy'
export const adminUsername = z.string().regex(/^[a-zA-Z0-9._-]{3,64}$/)
export const adminPassword = z.string().superRefine((value, ctx) => {
  const message = passwordPolicyError(value)
  if (message) ctx.addIssue({ code: 'custom', message })
})
export const adminCreateSchema = z
  .object({ username: adminUsername, password: adminPassword })
  .strict()
export const adminPasswordSchema = z
  .object({ password: adminPassword })
  .strict()
export const adminChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(72),
    password: adminPassword,
  })
  .strict()
export const adminStatusSchema = z.object({ isActive: z.boolean() }).strict()
