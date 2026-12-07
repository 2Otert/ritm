import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const mediaDirectory = new URL('./public/media/', import.meta.url)
const hasMedia = existsSync(mediaDirectory)
if (hasMedia) {
  const catalog = JSON.parse(readFileSync(new URL('./src/catalog.json', import.meta.url)))
  const missing = catalog.flatMap(({ id }) =>
    ['jpg', 'gif'].map(ext => id + '.' + ext).filter(file => !existsSync(new URL(file, mediaDirectory)))
  )
  if (missing.length) {
    throw new Error('В ' + fileURLToPath(mediaDirectory) + ' отсутствует ' + missing.length + ' файлов. Первый — ' + missing[0])
  }
}

export default defineConfig({
  base: './',
  define: { __RITM_MEDIA__: JSON.stringify(hasMedia) },
})
