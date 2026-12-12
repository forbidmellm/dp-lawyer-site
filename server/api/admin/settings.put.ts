import { saveSettings } from '../../services/settings'
import { readBoundedJson } from '../../utils/read-bounded-json'
export default defineEventHandler(async (event) =>
  saveSettings(await readBoundedJson(event, 20000)),
)
