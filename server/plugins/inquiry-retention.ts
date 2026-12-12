import { purgeInquiries } from '../services/inquiries'
export default defineNitroPlugin((nitro) => {
  purgeInquiries()
  const timer = setInterval(
    () => {
      purgeInquiries()
    },
    60 * 60 * 1000,
  )
  timer.unref()
  nitro.hooks.hook('close', () => {
    clearInterval(timer)
  })
})
