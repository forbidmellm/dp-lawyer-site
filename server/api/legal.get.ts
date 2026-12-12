import { currentLegal } from '../services/inquiries'
export default defineEventHandler(() => ({ document: currentLegal() }))
