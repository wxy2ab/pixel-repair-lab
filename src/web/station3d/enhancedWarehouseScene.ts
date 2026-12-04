import * as THREE from 'three'
import type { EnhancedState } from '../../shared/enhancedWarehouse'
import { enhancedCargoLayout, type EnhancedCargoLayout } from '../enhancedStationFrame'
import type { createStationModels } from './models'

type Models = ReturnType<typeof createStationModels>
export function createEnhancedScene(models: Models) {
  const group = new THREE.Group()
  const fittings = new Map<string, THREE.Group>()
  let cargo: EnhancedCargoLayout | undefined
  let previousPeek: boolean | undefined
  function update(board: EnhancedState | undefined, peek = false) {
    if (board === cargo?.board && peek === previousPeek) return cargo?.slots ?? []
    const needed = new Set<string>()
    function fit(key: string, code: string, state: boolean | string, x: number, y: number, elevation = 0) {
      needed.add(key)
      const signature = code + String(state)
      let fitting = fittings.get(key)
      if (!fitting || fitting.userData.signature !== signature) {
        if (fitting) group.remove(fitting)
        fitting = models.enhancedMechanism(code, state)
        fitting.userData.signature = signature
        group.add(fitting)
        fittings.set(key, fitting)
      }
      fitting.position.set(x, elevation, y)
      fitting.userData.cell = { x, y }
    }
    board?.tiles.forEach((tile, i) => {
      const x = i % board.width, y = Math.floor(i / board.width)
      if (tile !== '__' && tile !== '##') fit('tile' + i, tile, board.states[i], x, y)
      const token = board.objects[i]
      if (token?.[0] === 'p' && !peek) {
        const mount = tile === '##' ? .469 : tile[0] === 'd' ? .59 : 'cqx'.includes(tile[0]) ? .45 : .062
        fit('lever' + i, token, false, x, y, mount)
      }
    })
    for (const [key, fitting] of fittings) if (!needed.has(key)) {
      group.remove(fitting)
      fittings.delete(key)
    }
    if (board !== cargo?.board) cargo = board ? enhancedCargoLayout(board, cargo, true) : undefined
    previousPeek = peek
    return cargo?.slots ?? []
  }
  return { group, update }
}
