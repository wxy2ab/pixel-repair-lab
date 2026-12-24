// Render after models:build. portraits.webp: rows follow HERO_ORDER, columns follow the four growth stages.
// rivals.webp: one row in RIVAL_ORDER. Name a sheet (heroes or rivals) to draw only that one.
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const game = new URL('../src/web/minigames/hero-towers/', import.meta.url)
const sheets = process.argv[2] ? [process.argv[2]] : ['heroes', 'rivals']
const { outputFiles } = await build({
  stdin: {
    resolveDir: fileURLToPath(game),
    contents: `
      import * as THREE from 'three'
      import { HEROES, HERO_ORDER } from './hero'
      import { growthModel, heroGrowthStage } from './heroGrowth'
      import { ModelLibrary } from './models'
      import { WING_MOUNT } from './bosslook'
      import { RIVAL_ORDER } from './rivals'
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

      // How much of a rival's height its picture shows, from the top: faces for those who have one, all of the rest.
      const BUST = { vaulter: .8, softfist: .78, nightwalker: .82, titan: .62, copperman: .74, badger: .74, harpooner: .74, puppet: .7,
        exorcist: .7, mirrormage: .82, swordsaint: .66 }
      // Which way each one turns, so its trademark faces the viewer.
      const TURN = { ironhide: .55, salamander: .7, testudo: .62, kite: .25, vaulter: -.3, harpooner: -.35, swordsaint: -.3, exorcist: .35, pavise: .28,
        ironwing: .5, spellmoth: .3 }
      // What flies flat is held up to be seen, wings folded up this far.
      const TILT = { kite: .8, ironwing: .62, spellmoth: .85 }, WINGS = { ironwing: .62, spellmoth: .34 }

      function studio(tile, columns, rows) {
        const canvas = document.createElement('canvas')
        canvas.width = tile * columns
        canvas.height = tile * rows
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
        const dispose = () => { library.dispose(); solid.dispose(); glow.dispose(); renderer.dispose() }
        return { canvas, ctx, renderer, camera, scene, stand, library, mount, dispose }
      }

      export function rivals() {
        const tile = 160
        const { canvas, ctx, renderer, camera, scene, stand, library, mount, dispose } = studio(tile, RIVAL_ORDER.length, 1)
        for (const [column, id] of RIVAL_ORDER.entries()) {
          stand.clear()
          stand.rotation.set(TILT[id] ?? 0, TURN[id] ?? .22, 0)
          const wing = WING_MOUNT[id]
          mount(id, wing ? 'body' : 'root')
          if (wing) for (const side of [1, -1]) {
            const g = mount(id, 'wing')
            g.position.set(wing[0] * side, wing[1], wing[2])
            g.rotation.z = (WINGS[id] ?? -.12) * side
            g.scale.x = side
          }
          frame(stand, camera)
          const show = BUST[id] ?? 1
          if (show < 1) {
            const side = (camera.top - camera.bottom) * show
            const middle = (camera.left + camera.right) / 2
            camera.bottom = camera.top - side
            camera.left = middle - side / 2
            camera.right = middle + side / 2
            camera.updateProjectionMatrix()
          }
          renderer.render(scene, camera)
          ctx.drawImage(renderer.domElement, column * tile, 0, tile, tile)
          const pixels = ctx.getImageData(column * tile, 0, tile, tile).data
          let opaque = 0
          for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) opaque++
          if (opaque < tile * tile * .15) throw Error('Empty portrait: ' + id)
        }
        dispose()
        return canvas.toDataURL('image/webp', .92)
      }

      export function heroes() {
        const tile = 256, levels = [1, 5, 10, 15]
        const { canvas, ctx, renderer, camera, scene, stand, mount, dispose } = studio(tile, levels.length, HERO_ORDER.length)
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
        dispose()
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
  for (const sheet of sheets) {
    const encoded = await page.evaluate(name => window.portraits[name](), sheet)
    if (!encoded.startsWith('data:image/webp;base64,')) throw Error('WebP unavailable')
    const target = new URL(sheet === 'heroes' ? 'portraits.webp' : 'rivals.webp', game)
    await writeFile(target, Buffer.from(encoded.split(',')[1], 'base64'))
    console.log('Rendered ' + sheet + ' to ' + fileURLToPath(target))
  }
} finally {
  await browser.close()
}
