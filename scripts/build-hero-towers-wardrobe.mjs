// Generate the reward sheet from the actual battle models. Only the open comparison needs a live WebGL context.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'

const {outputFiles} = await build({
  stdin:{
    contents:`
      import { WebGLRenderer } from 'three'
      import { exhibit, previewAngle } from './games/hero-towers/RewardPreview'
      import { REWARDS } from './src/web/minigames/hero-towers/rewards'
      export function draw() {
        const sheet = document.createElement('canvas')
        const size = 208
        // Ten to a row. The hall works out the number of rows in the same way.
        sheet.width = size * 10
        sheet.height = size * Math.ceil(REWARDS.length / 10)
        const ctx = sheet.getContext('2d', {willReadFrequently:true})
        const renderer = new WebGLRenderer({antialias:true, alpha:true})
        renderer.setSize(size,size)
        // Give the particle samples a reproducible pose. This script runs in an isolated browser page.
        let seed = 23
        Math.random = () => ((seed = Math.imul(1664525,seed) + 1013904223 >>> 0) / 4294967296)
        for (const [index,r] of REWARDS.entries()) {
          const view = exhibit(r)
          view.draw(renderer,.15,previewAngle(r))
          const x = index%10 * size, y = Math.floor(index/10) * size
          ctx.drawImage(renderer.domElement,x,y)
          if (!ctx.getImageData(x,y,size,size).data.some((v,i) => i%4===3 && v)) throw Error('Empty preview for '+r.id)
          view.dispose()
        }
        renderer.dispose()
        return [REWARDS.length, sheet.toDataURL('image/webp', .95)]
      }
    `,
    loader:'ts', resolveDir:process.cwd()
  },
  bundle:true, format:'iife', globalName:'wardrobe', write:false, jsx:'automatic', define:{'process.env.NODE_ENV':'"production"'}
})
const browser = await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({offline:true})
  await page.addScriptTag({content:outputFiles[0].text})
  const [count, encoded] = await page.evaluate(() => window.wardrobe.draw())
  if (!encoded.startsWith('data:image/webp;base64,')) throw Error('WebP unavailable')
  await writeFile('games/hero-towers/art/wardrobe.webp',Buffer.from(encoded.split(',')[1],'base64'))
  console.log('Rendered ' + count + ' cosmetics into games/hero-towers/art/wardrobe.webp')
} finally { await browser.close() }
