// Runs after every edit: formats the file, then lints it. Exit code 2 sends the problem back to Claude.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'

const file = JSON.parse(readFileSync(0, 'utf8')).tool_input?.file_path
if (!file || relative(process.cwd(), file).startsWith('..')) process.exit(0)
const run = (...args) => spawnSync('npx', ['--no-install', ...args], { encoding: 'utf8' })
if (/\.(tsx?|mjs|css|json|md|ya?ml)$/.test(file)) run('prettier', '--write', '--ignore-unknown', file)
if (/\.(tsx?|mjs)$/.test(file)) {
  const r = run('oxlint', '--deny-warnings', file)
  if (r.status) {
    console.error(r.stdout + r.stderr)
    process.exit(2)
  }
}
