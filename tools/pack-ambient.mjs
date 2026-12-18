import sharp from 'sharp'
import { join } from 'node:path'
const sourceDir = process.argv[2]
if (!sourceDir) throw Error('Pass the folder containing the six extracted 1K-JPG packs')
const ids = ['Asphalt001', 'Ground023', 'Ground013', 'Bricks050', 'Concrete036', 'Metal007']
for (const mobile of [false, true]) {
  const edge = mobile ? 384 : 768
  const pad = edge / 24
  const tile = edge + 2 * pad
  const folder = 'public/assets/' + (mobile ? 'mobile/' : '') + 'surfaces/'
  const width = tile * 3,
    height = tile * 2
  const base = Buffer.alloc(width * height * 3),
    packs = Buffer.alloc(width * height * 3)
  for (const [i, id] of ids.entries()) {
    const part = async (channel, gray = false) => {
      let file = sharp(join(sourceDir, id + '_1K-JPG_' + channel + '.jpg')).resize(edge, edge)
      if (gray) file = file.greyscale()
      return file.raw().toBuffer()
    }
    const [c, n, r] = await Promise.all([part('Color'), part('NormalGL'), part('Roughness', true)])
    for (let y = 0; y < tile; y++)
      for (let x = 0; x < tile; x++) {
        const o = 3 * ((Math.floor(i / 3) * tile + y) * width + (i % 3) * tile + x)
        const j = ((y - pad + edge) % edge) * edge + ((x - pad + edge) % edge)
        for (let k = 0; k < 3; k++) {
          base[o + k] = c[3 * j + k]
          packs[o + k] = k === 2 ? r[j] : n[j * 3 + k]
        }
      }
  }
  for (const [name, pixels] of [
    ['base', base],
    ['normal-rough', packs],
  ]) {
    console.log(
      await sharp(pixels, { raw: { width, height, channels: 3 } })
        .webp({ quality: mobile ? 82 : 91, smartSubsample: true })
        .toFile(folder + 'ambient-' + name + '.webp'),
    )
  }
}
