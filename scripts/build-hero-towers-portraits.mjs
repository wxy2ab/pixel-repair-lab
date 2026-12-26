// Render after models:build. portraits.webp: rows follow HERO_ORDER, columns follow the four growth stages.
// rivals.webp: one row in RIVAL_ORDER. tricks.webp and troops.webp: twelve to a row in TRICK_ORDER and TROOP_ORDER.
// Name a sheet (heroes, rivals, tricks or troops) to draw only that one.
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const game = new URL('../src/web/minigames/hero-towers/', import.meta.url)
const sheets = process.argv[2] ? [process.argv[2]] : ['heroes', 'rivals', 'tricks', 'troops']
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
      import { TRICK_ORDER } from './tricks'
      import { ENEMIES, TROOP_ORDER } from './enemies'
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
        const dye = tint => { for (const m of [solid, glow]) m.color.set(tint ?? '#ffffff') }
        const dispose = () => { library.dispose(); solid.dispose(); glow.dispose(); renderer.dispose() }
        return { canvas, ctx, renderer, camera, scene, stand, library, dye, mount, dispose }
      }

      // Newcomers: how much is shown from the top, the turn of the body, the tilt of what flies flat, the wings, and what belongs to them besides the body.
      const FACES = {
        powderimp: [.86, .3], hyena: [1, .75], boulderer: [.92, .2], spurox: [1, .7], leaper: [1, .5], fogbearer: [.78, .25], shutshell: [1, .4], coinsnatcher: [.86, -.3], strawcloak: [.78, .3],
        towershield: [.86, .35], drunkfist: [.8, -.3], platebearer: [.74, .25], eggmother: [1, .6], bladetwin: [.78, .3], chainmate: [.8, .3], parasol: [.8, .3], snowroll: [1, .85],
        waxrunner: [.72, .2], ramcrew: [1, .8], avenger: [.7, .3], hourmummy: [.72, .3], stelebearer: [.76, .3], flagheir: [1, .25], slimesnail: [1, .85], chariot: [1, .95], soulbanner: [.7, .2],
        nestdoll: [1, .25], phantom: [.72, .3], briarback: [1, .7], frostskater: [.76, .5], hushstone: [.7, .3], twofold: [.72, .15], gorger: [.8, .3], billhook: [.72, .3], lodecrab: [1, .5],
        scapegoat: [1, .6], silkworm: [1, .8], bodyguard: [.74, .2], stiltman: [1, .3], mimic: [1, .45], ninecat: [1, .55], bellmonk: [.76, .25], wrecker: [.74, .3], shadestitcher: [.68, .3],
        spelltoad: [1, .4], warwagon: [1, .7], mountebank: [.74, .25], forceborrower: [.74, .35], anvilbrute: [.72, .3], plaguedoctor: [.7, .45], bonepicker: [.76, .3], rivetsmith: [.8, .35],
        shieldroller: [.8, .35], sailcart: [1, .7], armyant: [1, .65], twinhead: [.64, .15], relayrunner: [.76, .35], nullhound: [1, .7], halberdier: [.72, .3], echomonk: [.76, .3],
        astralguard: [.72, .25],
        airbarge: [1, .7], hivequeen: [1, .6, .2, .5], swooper: [1, .55, .45, .5], lumenjelly: [1, .3], dragonfly: [1, .6, .6, .2], dreadowl: [1, .3, .25, .35], emberchick: [1, .45, .2, .5],
        stormpetrel: [1, .5, .8, .3], cloudray: [1, .45, .8, .3], cloudsheep: [1, .55], vulture: [1, .5, .45, .45],
      }
      const PARTS = {
        twofold: [['disc', 0, 1.1, -.44, 1.25]], ramcrew: [['ram', 0, .62, .1]], sailcart: [['sail', 0, 0, 0]], chariot: [['horse', -.3, 0, 1.4], ['horse', .3, 0, 1.4]], snowroll: [['ball', 0, .5, .99]],
        flagheir: [['flag', -.34, .16, .1]], astralguard: [['ring', 0, .5, 0, 1.25]],
      }
      // The troops of the first chapters, in the same way.
      const OLD_FACES = {
        grunt: [.9, .3], wolf: [1, .75], orc: [.84, .3], rat: [1, .75], bat: [1, .35, .45, .35], knight: [.76, .3], pikeling: [1, .3], boarrider: [1, .7], raider: [.8, .3],
        ironvanguard: [.92, .35], shaman: [.8, .3], crow: [1, .5, .5, .4], spider: [1, .5], legionary: [.92, .35], crossbow: [.8, .35], gargoyle: [1, .3, .15, .35], scarab: [1, .6],
        medic: [.8, -.3], wraith: [.8, .3], drummer: [.9, .3], troll: [.82, .3], hexhunter: [.76, .3], mudling: [1, .35], emberling: [1, .35], magmabrute: [.9, .3], skeleton: [.76, .3],
        absorbguard: [.84, .35], gremlin: [1, .3], summoner: [.76, .3], slime: [1, .3], terracotta: [.86, .3], golem: [.9, .3], mosshulk: [1, .35], hurler: [.86, .3], imp: [1, .3],
        bloodlord: [.74, .3], warlock: [.76, .3], aegis: [.88, .4], cloudlancer: [1, .6, .2, .45], wyvern: [1, .55, .4, .4], wardweaver: [.76, .3], windbanner: [.9, .3],
        siegecaller: [.84, .35], tidepriest: [.78, .3], duskmarshal: [.78, .3], stormchief: [.78, .3], grublet: [1, .7], bee: [1, .5, .2, .5], silkmoth: [1, .4, .55, .4],
      }
      export const troops = () => lineup(TROOP_ORDER, OLD_FACES)
      export const tricks = () => lineup(TRICK_ORDER, FACES)
      function lineup(order, faces) {
        const tile = 128, columns = 12
        const { canvas, ctx, renderer, camera, scene, stand, library, dye, mount, dispose } = studio(tile, columns, Math.ceil(order.length / columns))
        for (const [at, id] of order.entries()) {
          const [show, turn, tilt = 0, fold = -.12] = faces[id] ?? [1, .3], wing = WING_MOUNT[id]
          dye(ENEMIES[id].tint)
          stand.clear()
          stand.rotation.set(tilt, turn, 0)
          mount(id, library.has(id, 'root') ? 'root' : 'body')
          if (wing) for (const side of [1, -1]) {
            const g = mount(id, 'wing')
            g.position.set(wing[0] * side, wing[1], wing[2])
            g.rotation.z = fold * side
            g.scale.x = side
          }
          for (const [joint, x, y, z, size = 1] of PARTS[id] ?? []) { const g = mount(id, joint); g.position.set(x, y, z); g.scale.setScalar(size) }
          frame(stand, camera)
          if (show < 1) {
            const side = (camera.top - camera.bottom) * show, middle = (camera.left + camera.right) / 2
            camera.bottom = camera.top - side
            camera.left = middle - side / 2
            camera.right = middle + side / 2
            camera.updateProjectionMatrix()
          }
          renderer.render(scene, camera)
          const x = at % columns * tile, y = Math.floor(at / columns) * tile
          ctx.drawImage(renderer.domElement, x, y, tile, tile)
          const pixels = ctx.getImageData(x, y, tile, tile).data
          let opaque = 0
          for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) opaque++
          if (opaque < tile * tile * .12) throw Error('Empty portrait: ' + id)
        }
        dispose()
        return canvas.toDataURL('image/webp', .9)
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
    const target = new URL(sheet === 'heroes' ? 'portraits.webp' : sheet + '.webp', game)
    await writeFile(target, Buffer.from(encoded.split(',')[1], 'base64'))
    console.log('Rendered ' + sheet + ' to ' + fileURLToPath(target))
  }
} finally {
  await browser.close()
}
