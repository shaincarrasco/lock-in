// Converts the MIT body artwork from react-muscle-highlighter into compact path data.
// usage: node scripts/build-body.mjs path/to/react-muscle-highlighter/dist/esm
import { writeFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const root = pathToFileURL(process.argv[2] + '/')
const load = async (f) => Object.values(await import(new URL(`assets/${f}.js`, root)))[0]
const conv = (parts) => Object.fromEntries(parts.map((p) => [p.slug, Object.values(p.path).flat().join(' ')]))
const outline = (f) => [...readFileSync(new URL(`components/${f}.js`, root), 'utf8').matchAll(/ d: "([^"]+)"/g)].map((m) => m[1])
const out = {}
for (const [sex, a, b, w] of [
  ['male', 'bodyFront', 'bodyBack', 'SvgMaleWrapper'],
  ['female', 'bodyFemaleFront', 'bodyFemaleBack', 'SvgFemaleWrapper'],
]) {
  const [front, back] = outline(w)
  out[sex] = { front: { outline: front, parts: conv(await load(a)) }, back: { outline: back, parts: conv(await load(b)) } }
}
writeFileSync('src/data/body-paths.json', JSON.stringify(out))
