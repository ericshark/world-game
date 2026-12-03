// Builds the globe textures in public/textures/ from NASA imagery (public domain):
// - earth.webp: Dual-summer Blue Marble Next Generation composite (July 2004 Northern Hemisphere +
//   January 2004 Southern Hemisphere, smoothly feathered across the equator). Cloud-free with
//   shaded topography and bathymetry, removing seasonal winter snow while preserving permanent
//   ice caps (Greenland, Antarctica, high mountain ranges).
// - night.webp: Black Marble 2016, city lights at night, for the Night Earth modifier.
// Each comes in a full (8192px) and a 4096-wide "-4k" version for phones and smaller GPUs.
// Run with `npm run build:texture` (pass `--earth-only` to rebuild only the day Earth).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import sharp from 'sharp'

const EARTH_NORTH = {
  url: 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg',
  cache: '.cache/blue-marble-200407-21600.jpg',
}
const EARTH_SOUTH = {
  url: 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/january/world.topo.bathy.200401.3x21600x10800.jpg',
  cache: '.cache/blue-marble-200401-21600.jpg',
}
const NIGHT = {
  url: 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg',
  cache: '.cache/black-marble-13500.jpg',
}

// 8192 is the largest texture width every desktop GPU supports, and plenty for continent-level
// zoom. Phones get 4096: an 8192 texture takes ~170 MB of GPU memory with mipmaps.
const WIDTHS = { '': 8192, '-4k': 4096 }
const earthOnly = process.argv.includes('--earth-only')

mkdirSync('.cache', { recursive: true })
mkdirSync('public/textures', { recursive: true })

function ensureDownload(source) {
  if (!existsSync(source.cache)) {
    console.log(`Downloading ${source.url}`)
    execFileSync('curl', ['-sSLf', '-o', source.cache, source.url], { stdio: 'inherit' })
  }
}

/**
 * Composites Northern summer (July) and Southern summer (January) with a smooth cosine feather
 * across +/-8 degrees latitude around the equator.
 */
async function buildDualSummerEarth(width) {
  const height = width / 2
  const [northBuf, southBuf] = await Promise.all([
    sharp(EARTH_NORTH.cache, { limitInputPixels: false })
      .resize(width, height)
      .removeAlpha()
      .raw()
      .toBuffer(),
    sharp(EARTH_SOUTH.cache, { limitInputPixels: false })
      .resize(width, height)
      .removeAlpha()
      .raw()
      .toBuffer(),
  ])

  const out = Buffer.allocUnsafe(northBuf.length)
  const midY = height / 2
  // +/-8 degrees out of 180 degrees total latitude
  const blendHalfRows = Math.round((8 / 180) * height)
  const startBlend = midY - blendHalfRows
  const endBlend = midY + blendHalfRows
  const rowBytes = width * 3

  for (let y = 0; y < height; y++) {
    const offset = y * rowBytes
    if (y <= startBlend) {
      northBuf.copy(out, offset, offset, offset + rowBytes)
    } else if (y >= endBlend) {
      southBuf.copy(out, offset, offset, offset + rowBytes)
    } else {
      const t = (y - startBlend) / (endBlend - startBlend)
      // Smooth cosine weight: 0 = pure north (July), 1 = pure south (January)
      const southWeight = 0.5 - 0.5 * Math.cos(Math.PI * t)
      const northWeight = 1 - southWeight
      for (let i = 0; i < rowBytes; i++) {
        out[offset + i] = Math.round(
          northBuf[offset + i] * northWeight + southBuf[offset + i] * southWeight,
        )
      }
    }
  }

  return sharp(out, { raw: { width, height, channels: 3 } })
}

ensureDownload(EARTH_NORTH)
ensureDownload(EARTH_SOUTH)

for (const [suffix, width] of Object.entries(WIDTHS)) {
  const output = `public/textures/earth${suffix}.webp`
  const composited = await buildDualSummerEarth(width)
  await composited.webp({ quality: 80, effort: 5 }).toFile(output)
  const sizeMb = (statSync(output).size / 1024 / 1024).toFixed(1)
  console.log(`Wrote ${output} (${width}x${width / 2}, ${sizeMb} MB)`)
}

if (!earthOnly) {
  ensureDownload(NIGHT)
  for (const [suffix, width] of Object.entries(WIDTHS)) {
    const output = `public/textures/night${suffix}.webp`
    await sharp(NIGHT.cache, { limitInputPixels: false })
      .resize(width, width / 2)
      .webp({ quality: 80, effort: 5 })
      .toFile(output)
    const sizeMb = (statSync(output).size / 1024 / 1024).toFixed(1)
    console.log(`Wrote ${output} (${width}x${width / 2}, ${sizeMb} MB)`)
  }
}
