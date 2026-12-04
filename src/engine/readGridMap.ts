import { blockingGridDevice } from '../shared/gridDevices'
import { enhancedProjection, type EnhancedState } from '../shared/enhancedWarehouse'
import type { GridSnapshot, Json, Scenario } from '../shared/types'

export function readGridMap(scenario: Scenario, state: GridSnapshot): Json {
  const exit = scenario.objectives.find(goal => goal.type === 'exit')
  if (state.enhanced) {
    const s = state.enhanced, { tiles, boxes, targets } = enhancedProjection(s)
    const shape = (o: { x:number; y:number }) => o.y * s.width + o.x
    const suits = boxes.map(b => s.objects[shape(b)]![1])
    const bays = targets.map(t => s.tiles[shape(t)][1])
    const colors: Record<string,string> = { H:'red', C:'green', D:'blue', S:'purple', A:'teal' }
    return {
      tiles, start:[state.player.x,state.player.y], goal:exit ? [exit.x,exit.y] : null,
      boxes:boxes.map(b => [b.x,b.y]), targets:targets.map(t => [t.x,t.y]),
      box_types:boxes.map(b => b.type ?? 'cargo'), box_suits:suits.map(suit => suit === 'X' ? null : suit),
      target_suits:bays, box_colors:suits.map(suit => colors[suit] ?? null), target_colors:bays.map(suit => colors[suit]),
      enhanced:readMechanisms(s),
    }
  }
  const tiles = scenario.tiles.map((row, y) => [...row].map((tile, x) =>
    blockingGridDevice(scenario, state.devices, { x, y }) ? '#' : tile).join(''))
  return { tiles, start: [state.player.x, state.player.y], goal: exit ? [exit.x, exit.y] : null,
    ...(scenario.warehouse && {
      ...(scenario.warehouse.boxes.some(box => box.type === 'blocker') && {
        box_types: (state.boxes ?? []).map(box => box.type ?? 'cargo'),
      }),
      ...(scenario.warehouse.boxes.some(box => box.color) && {
        box_colors: (state.boxes ?? []).map(box => box.color ?? null),
        target_colors: scenario.warehouse.targets.map(target => target.color ?? null),
      }),
      boxes: (state.boxes ?? []).map(box => [box.x, box.y]),
      targets: scenario.warehouse.targets.map(target => [target.x, target.y]),
    }),
  }
}

// Individual four-character cells are directly addressable from Python.
// Compact flags fit the interpreter's collection limits even on a 20x20 map.
function readMechanisms(s: EnhancedState): Json {
  const cells: string[][] = [], states: string[] = []
  for (let y = 0; y < s.height; y++) {
    const offset = y * s.width, row: string[] = []
    let flags = ''
    for (let x = 0; x < s.width; x++) {
      const i = offset + x, latch = s.states[i]
      row.push(s.tiles[i] + (s.objects[i] ?? '__'))
      flags += typeof latch === 'string' ? latch[1] : latch ? '+' : '.'
    }
    cells.push(row)
    states.push(flags)
  }
  const players = ['@1','@2'].map(o => {
    const i = s.objects.indexOf(o)
    return i < 0 ? null : [i % s.width, Math.floor(i / s.width)]
  })
  return { cells, states, players, active:s.active, steps:s.steps, pushes:s.pushes }
}
