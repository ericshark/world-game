import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'

/** Shared fingerprint for assets served from fixed names in public/. */
export function assetVersion(): string {
  const hash = createHash('sha1')
  const walk = (directory: string) => {
    const files = readdirSync(new URL(`../${directory}/`, import.meta.url), { withFileTypes: true })
    for (const file of files.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
      const path = `${directory}/${file.name}`
      if (file.isDirectory()) walk(path)
      else hash.update(path).update(readFileSync(new URL(`../${path}`, import.meta.url)))
    }
  }
  for (const directory of ['public/data', 'public/textures', 'public/fonts', 'public/flags']) {
    walk(directory)
  }
  return hash.digest('hex').slice(0, 10)
}
