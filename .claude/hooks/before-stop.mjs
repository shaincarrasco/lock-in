// Runs when Claude is about to say it is done: types, unit tests and the guard have to pass first.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

if (JSON.parse(readFileSync(0, 'utf8')).stop_hook_active) process.exit(0)
const changed = spawnSync('git', ['status', '--porcelain', '--', 'src', 'tests', 'scripts', 'index.html'], { encoding: 'utf8' }).stdout
if (!changed) process.exit(0)
for (const script of ['guard', 'typecheck', 'test']) {
  const r = spawnSync('npm', ['run', '-s', script], { encoding: 'utf8' })
  if (r.status) {
    console.error(`npm run ${script} failed:\n${(r.stdout + r.stderr).slice(-4000)}`)
    process.exit(2)
  }
}
