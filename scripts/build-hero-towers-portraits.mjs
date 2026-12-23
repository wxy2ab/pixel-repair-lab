// Render after models:build. Rows follow HERO_ORDER, columns follow the four growth stages.
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const game = new URL('../src/web/minigames/hero-towers/', import.meta.url)
const { outputFiles } = await build({
  stdin: {
    resolveDir: fileURLToPath(game),
    contents: `
      import * as THREE from 'three'
      import { HEROES, HERO_ORDER } from './hero'
      import { growthModel, heroGrowthStage } from './heroGrowth'
      import { ModelLibrary } from './models'
      import shapes from './sculpts.generated.json'

      // Fit the fully equipped hero once so the framing stays fixed across level changes.
      function frame(stand, camera) {
        const box = new THREE.Box3()
        const point = new THREE.Vector3()
        stand.updateMatrixWorld()
        stand.traverse(mesh => {
          if (!mesh.isMesh) return
          const vertices = mesh.geometry.getAttribute('position')
          for (let i = 0; i < vertices.count; i++) {
            point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
            box.expandByPoint(point)
          }
        })
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        const half = Math.max(size.x, size.y) * .534
        camera.left = center.x - half
        camera.right = center.x + half
        camera.bottom = center.y - half
        camera.top = center.y + half
        camera.updateProjectionMatrix()
      }

      export function draw() {
        const tile = 256, levels = [1, 5, 10, 15]
        const canvas = document.createElement('canvas')
        canvas.width = tile * levels.length
        canvas.height = tile * HERO_ORDER.length
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        ctx.imageSmoothingQuality = 'high'
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
        renderer.setSize(tile * 2, tile * 2)
        const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 30)
        camera.position.set(0, 4.3, 8)
        camera.lookAt(0, 0, 0)
        camera.updateMatrixWorld()
        const scene = new THREE.Scene(), stand = new THREE.Group()
        const key = new THREE.DirectionalLight(0xfff4de, 2.05)
        key.position.set(4, 7, 5)
        const rim = new THREE.DirectionalLight(0xadcaff, 1.65)
        rim.position.set(-3, 5, -5)
        scene.add(stand, key, rim, new THREE.HemisphereLight(0xfffaff, 0xb1bbef, 1.85))
        const library = new ModelLibrary(shapes)
        const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
        const glow = new THREE.MeshBasicMaterial({ vertexColors: true })
        function mount(model, joint) {
          if (!library.has(model, joint)) throw Error('Missing portrait geometry: ' + model + '/' + joint)
          const g = library.get(model, joint), obj = new THREE.Group()
          if (g.solid) obj.add(new THREE.Mesh(g.solid, solid))
          if (g.glow) obj.add(new THREE.Mesh(g.glow, glow))
          stand.add(obj)
          return obj
        }

        for (const [row, id] of HERO_ORDER.entries()) {
          stand.clear()
          stand.rotation.y = .18
          const model = HEROES[id].model
          mount(model, 'body')
          const arm = mount(model, 'arm')
          arm.position.set(.34, .8, 0)
          arm.rotation.set(.28, .22, .23, 'YXZ')
          const ranks = [1, 2, 3].map(rank => mount(growthModel(id), 'rank' + rank))
          frame(stand, camera)
          for (const [column, level] of levels.entries()) {
            ranks.forEach((part, i) => { part.visible = i < heroGrowthStage(level) })
            renderer.render(scene, camera)
            const x = column * tile, y = row * tile
            ctx.drawImage(renderer.domElement, x, y, tile, tile)
            const pixels = ctx.getImageData(x, y, tile, tile).data
            let opaque = 0
            for (let i = 0; i < tile * tile; i++) {
              if (!pixels[i * 4 + 3]) continue
              if (i < tile || i >= (tile - 1) * tile || i % tile === 0 || i % tile === tile - 1)
                throw Error('Clipped portrait: ' + id + ' level ' + level)
              opaque++
            }
            if (opaque < tile * tile * .1) throw Error('Empty portrait: ' + id + ' level ' + level)
          }
        }
        library.dispose()
        solid.dispose()
        glow.dispose()
        renderer.dispose()
        return canvas.toDataURL('image/webp', 1)
      }
    `,
  },
  bundle: true, format: 'iife', globalName: 'portraits', write: false,
})

const channel = process.env.PLAYWRIGHT_CHANNEL || (existsSync(chromium.executablePath()) ? undefined : 'chrome')
const browser = await chromium.launch({ channel, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ offline: true })
  await page.addScriptTag({ content: outputFiles[0].text })
  const encoded = await page.evaluate(() => window.portraits.draw())
  if (!encoded.startsWith('data:image/webp;base64,')) throw Error('WebP unavailable')
  const target = new URL('portraits.webp', game)
  await writeFile(target, Buffer.from(encoded.split(',')[1], 'base64'))
  console.log('Rendered hero portraits to ' + fileURLToPath(target))
} finally {
  await browser.close()
}
