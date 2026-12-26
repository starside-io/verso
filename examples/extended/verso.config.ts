import { defineConfig } from '@starside-io/verso-runtime'
import { splitImage } from './layouts/split-image.ts'

export default defineConfig({
  layouts: [splitImage],
})
