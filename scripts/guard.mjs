// Fails when something that must never ship shows up: keys, personal data, or a look this app does not use.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const RULES = [
  {
    why: 'looks like a secret key',
    re: /sk-ant-[\w-]{12,}|sk-[A-Za-z0-9]{24,}|ghp_\w{20,}|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY/,
    all: true,
  },
  { why: 'a packed setup code holds private data', re: /lockin1\.[\w-]{40,}/, all: true },
  { why: 'an email address', re: /[\w.+-]+@(gmail|icloud|yahoo|outlook|hotmail)\.com|@\w+\.edu\b/i, all: true },
  { why: 'all caps labels are not part of this look', re: /\buppercase\b|text-transform/ },
  { why: 'monospace is not part of this look', re: /\bfont-mono\b|monospace/ },
  { why: 'gradients on text, glows and neon are not part of this look', re: /bg-clip-text|text-shadow|drop-shadow-\[/ },
  {
    why: 'use a color token from src/index.css',
    re: /\b(?:bg|text|border|fill|stroke)-(?:red|blue|green|yellow|purple|violet|indigo|pink|orange|gray|slate|zinc|neutral)-\d{2,3}\b/,
  },
  { why: 'raw HTML is never rendered', re: /dangerouslySetInnerHTML|\.innerHTML\s*=/ },
]
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((f) => f && existsSync(f) && !/\.(png|woff2|task)$|package-lock|scripts\/guard/.test(f))
let bad = 0
for (const file of files) {
  const look = /^src\/.*\.(tsx|css)$/.test(file)
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const r of RULES)
        if ((r.all || look) && r.re.test(line)) {
          console.error(`${file}:${i + 1} ${r.why}`)
          bad++
        }
    })
}
if (bad) process.exit(1)
console.log(`Checked ${files.length} files. Nothing that should not ship.`)
