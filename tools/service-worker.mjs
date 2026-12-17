// Generate a cache version from build contents, including unversioned glTF URLs.
import { createHash } from 'node:crypto'
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
const hash = createHash('sha256')
const shell = ['/', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest', '/mark.svg']
for (const file of (await readdir('dist', { recursive: true, withFileTypes: true })).filter((f) =>
  f.isFile(),
)) {
  const path = join(file.parentPath, file.name)
  hash.update(await readFile(path))
  if (/\.(js|css|woff2)$/.test(file.name) && file.name !== 'sw.js')
    shell.push('/assets/' + file.name)
}
const worker = await readFile('tools/sw.js', 'utf8')
const build = hash.update(worker).digest('hex').slice(0, 16)
await writeFile(
  'dist/sw.js',
  "const cacheName='relay-yard-" +
    build +
    "'\nconst shell=" +
    JSON.stringify(shell) +
    '\n' +
    worker,
)
