import { spawn } from 'node:child_process'

const args = process.argv.slice(2)
const child = spawn(process.execPath, args, {
  stdio: ['inherit', 'pipe', 'pipe'],
})
let output = ''
for (const stream of [child.stdout, child.stderr]) {
  stream.on('data', (chunk) => {
    const text = chunk.toString()
    output += text
    ;(stream === child.stdout ? process.stdout : process.stderr).write(chunk)
  })
}
child.on('error', (error) => {
  console.error(error)
  process.exitCode = 1
})
child.on('close', (code) => {
  if (code !== 0 || /\bwarn(?:ing)?\b/i.test(output)) {
    process.exitCode = code || 1
  }
})
