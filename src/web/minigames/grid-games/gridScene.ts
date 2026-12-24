import * as THREE from 'three'
import { A3GameVfxPreset, createVfxDirector } from '../../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { sculptGeometry } from '../../sculptGeometry'

export type GridFrame = {
  colors: (string | null)[]
  // An exploded cell or the rows cleared by one placement, in board coordinates.
  hit: number | number[] | null
}

export function createGridScene(canvas: HTMLCanvasElement, model: 'survey-cap' | 'cascade-gem', cols: number, rows: number) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!gl) throw new Error('WebGL2 unavailable')
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  const scene = new THREE.Scene()
  // Compensate for the camera tilt so projected tile centres stay on the DOM grid.
  const tilt = .46, halfHeight = rows / 2 * Math.cos(tilt)
  const camera = new THREE.OrthographicCamera(-cols / 2, cols / 2, halfHeight, -halfHeight, .1, 60)
  camera.position.set(0, 24 * Math.cos(tilt), 24 * Math.sin(tilt))
  camera.lookAt(0, 0, 0)
  const sun = new THREE.DirectionalLight('#fffbee', 2.4)
  sun.position.set(-4, 7, -3)
  const mesh = new THREE.InstancedMesh(sculptGeometry(model), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .64,
  }), cols * rows)
  mesh.frustumCulled = false
  const sparks = createVfxDirector({ presets: {
    glint: { ...A3GameVfxPreset.PICKUP_SPARKLE, maxParticles: 96, speed: [1, 3.2], size: [.06, .15],
      lifetime: [.18, .46], gravity: [0, 0, 2], depthTest: false, appearance: 'circular' },
  } })
  scene.add(mesh, sun, new THREE.HemisphereLight('#effaff', '#b3bcff', 1.65), sparks.container)
  const matrix = new THREE.Matrix4(), tint = new THREE.Color()
  const x = (i: number) => i % cols + .5 - cols / 2
  const z = (i: number) => Math.floor(i / cols) + .5 - rows / 2
  let lastHit: GridFrame['hit'] | undefined
  let frame = 0, lastTime = 0
  function draw() { renderer.render(scene, camera) }
  function animate(time: number) {
    sparks.update(Math.max(0, time - lastTime) / 1000, camera)
    lastTime = time
    draw()
    frame = sparks.systems.get('glint')!.activeCount ? requestAnimationFrame(animate) : 0
  }
  const resize = new ResizeObserver(() => {
    const ratio = Math.min(window.devicePixelRatio, 2)
    renderer.setSize(Math.max(1, canvas.clientWidth * ratio), Math.max(1, canvas.clientHeight * ratio), false)
    draw()
  })
  resize.observe(canvas)
  function update({ colors, hit }: GridFrame) {
    mesh.count = 0
    colors.forEach((color, i) => {
      if (!color) return
      mesh.setMatrixAt(mesh.count, matrix.makeTranslation(x(i), -.16, z(i)))
      mesh.setColorAt(mesh.count++, tint.set(color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    if (hit !== lastHit && lastHit !== undefined) {
      const mine = typeof hit === 'number'
      const cells = mine ? [hit] : hit?.flatMap(row => Array.from({ length: cols }, (_, c) => row * cols + c)) ?? []
      if (!cells.length) sparks.systems.get('glint')!.clear()
      else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const i of cells) sparks.play('glint', {
          position: [x(i), .25, z(i)], count: mine ? 28 : 5, direction: [0, 1, -.45], spread: 1.7,
          colorStart: mine ? ['#fff0ac', '#ff6b37'] : ['#a2ffdf', '#fff5bf'], colorEnd: mine ? '#f94b29' : '#77afff',
        })
        if (!frame) {
          lastTime = performance.now()
          frame = requestAnimationFrame(animate)
        }
      }
    }
    lastHit = hit
    draw()
  }
  return { update, dispose() {
    resize.disconnect()
    cancelAnimationFrame(frame)
    sparks.dispose()
    mesh.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  } }
}
