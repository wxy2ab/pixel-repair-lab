import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createEnhancedState, encodeEnhancedDesign, enhancedProjection, isEnhancedSolved, stepEnhanced, type EnhancedAction, type EnhancedState } from '../shared/enhancedWarehouse'
import { replayEnhanced, solveEnhancedWarehouse } from '../shared/enhancedWarehouseSolver'
import { runProgram } from './run'
import type { GridLevel } from '../shared/types'

const board = (...rows: string[]) => createEnhancedState(rows.map(row => row.replaceAll(' ', '')).join('\n'))
function play(state: EnhancedState, actions: string) {
  for (const a of actions) {
    const next = stepEnhanced(state, a as EnhancedAction)
    assert.equal(next.ok, true, 'expected legal action ' + a)
    state = next.state
  }
  return state
}
function solve(state: EnhancedState) {
  const r = solveEnhancedWarehouse(state, { maxMs: 45000 })
  assert.equal(r.status, 'solved')
  const final = replayEnhanced(state, r.actions)
  assert.ok(final && isEnhancedSolved(final))
  return { actions: r.actions, final }
}
function programLevel(state: EnhancedState): GridLevel {
  const { tiles, start, boxes, targets } = enhancedProjection(state)
  const title = { zh: '仓库', en: 'Warehouse' }
  return {
    version: 1, kind: 'grid', id: 'advanced-warehouse', order: 1, title, brief: title, concept: title, hints: [],
    tiles, start, warehouse: { collection: 'enhanced', boxes, targets, enhanced: { design: encodeEnhancedDesign(state) } },
    objectives: [{ type: 'parkBoxes' }], allowedApi: ['move', 'read_map', 'scan'], cards: [], solutionCards: []
  }
}

test('four-character layers retain shape, occupant and row widths', () => {
  const state = board('__@1 --$X .H$H iD$D .A$A .S$S .C$C')
  assert.ok(isEnhancedSolved(state))
  assert.deepEqual(createEnhancedState(encodeEnhancedDesign(state)), state)
  assert.equal(enhancedProjection(state).boxes.filter(b => b.type === 'blocker').length, 1)
  assert.throws(() => board('__@1 __$H __!X .H__'), /Unknown/)
  assert.throws(() => board('__@1 __$H .D__'), /matching/)
  assert.throws(() => board('__@1 .H$H', '____'), /width/)
  assert.throws(() => board('__@1 __@1 .H$H'), /exactly/)
  assert.equal(isEnhancedSolved(board('__@1 .H$X __$H')), false)
})

test('pits accept expendable crates, boxed fragile floor survives until an avatar leaves', () => {
  const start = board('__@1 00$X OO__ ____ .H$H')
  const a = play(start, 'R')
  assert.equal(a.tiles[1], '00')
  assert.equal(a.states[1], true)
  assert.equal(a.states[2], '$X')
  const b = play(a, 'R')
  assert.equal(b.tiles[1], 'OO')
  assert.equal(b.states[1], false)
  assert.equal(b.objects[2], '@1')
  assert.equal(start.states[1], false)
  assert.equal(start.states[2], false)
  const c = play(board('00@1 OO__ __@2 .H$H'), 'R')
  assert.equal(c.active, 2)
  assert.equal(c.tiles[0], 'OO')
  assert.equal(c.objects.includes('@1'), false)
  assert.ok(!c.fallen)
  assert.equal(play(board('__@1 OO__ .H$H'), 'R').fallen, true)
  assert.equal(play(board('__@1 __ob OO__ .H$H'), 'R').states[2], false)
})

test('rails restrict both ends of a push and valves rotate rails below people', () => {
  assert.equal(stepEnhanced(board('__@1 ||$H .H__'), 'R').ok, false)
  assert.equal(stepEnhanced(board('__@1 __$H ||__ .H__'), 'R').ok, false)
  assert.equal(stepEnhanced(board('__@1 __$H v>__ .H__'), 'R').ok, false)
  assert.equal(play(board('__@1 __$H <v__ .H__'), 'R').objects[2], '$H')
  const state = board('q0__ --@1 ||$H .H__')
  const turned = play(state, 'l')
  assert.deepEqual(turned.tiles, ['q1', '||', '||', '.H'])
  assert.equal(turned.steps, 0)
  assert.equal(stepEnhanced(turned, 'R').ok, false)
  assert.equal(play(board('__@1 ||__ .H$H'), 'R').objects[1], '@1')
})

test('directional magnets pin adjacent boxes until a blocked switch is turned from the side', () => {
  const state = board('____ ____ cv__ ____', '##p^ __@1 __$H .H__')
  assert.equal(stepEnhanced(state, 'R').ok, false)
  const next = stepEnhanced(state, 'l')
  assert.ok(next.ok)
  assert.equal(next.state.steps, 0)
  assert.equal(next.state.tiles[2], 'c<')
  assert.ok(next.events.some(e => e.kind === 'switch'))
  assert.ok(isEnhancedSolved(play(next.state, 'R')))
  assert.equal(solve(state).actions, 'lR')
  const movable = board('__@1 __p> ____ .H$H')
  assert.equal(stepEnhanced(movable, 'r').ok, false)
  assert.equal(play(movable, 'R').objects[2], 'p>')
})

test('pressure gates track each suit and defer closure while a doorway is occupied', () => {
  const state = board('__@1 bH__ bC__ ____', 'dH__ dC__ eC__ .H$H')
  const heart = play(state, 'R'), next = play(heart, 'R')
  assert.deepEqual(heart.tiles.slice(4, 7), ['eH', 'dC', 'eC'])
  assert.deepEqual(next.tiles.slice(4, 7), ['dH', 'eC', 'dC'])
  const dual = board('__@1 bH__ ##__ ##__ ##__', '__@2 __$H dH__ .H__ ##__')
  const occupied = play(dual, 'RSRS')
  assert.equal(occupied.objects[7], '$H')
  assert.equal(play(occupied, 'L').tiles[7], 'eH')
  const released = play(occupied, 'LSRL')
  assert.equal(released.tiles[7], 'dH')
  assert.ok(isEnhancedSolved(released))
  assert.equal(solve(dual).final.steps, 3)
})

test('ice slides on contact, arrows constrain people and a detonator clears the actual blast area', () => {
  const ice = board('__@1 __$H ~~__ iH__ ##__')
  const slide = stepEnhanced(ice, 'R')
  assert.ok(isEnhancedSolved(slide.state))
  assert.ok(slide.events.some(e => e.via === 'ice'))
  assert.equal(slide.state.pushes, 1)
  assert.equal(stepEnhanced(board('__@1 w<__ .H$H'), 'R').ok, false)
  assert.equal(stepEnhanced(board('w^@1 ____ .H$H'), 'R').ok, false)
  const blast = board('x0__ __@1 ____ ____ ____', '____ ____ __ob __$X .H$H')
  const fired = stepEnhanced(blast, 'l')
  assert.ok(fired.ok)
  assert.equal(fired.state.tiles[0], 'x1')
  assert.equal(fired.state.objects.includes('$X'), false)
  assert.equal(fired.state.objects.includes('ob'), false)
  assert.equal(fired.state.steps, 0)
  assert.ok(!fired.state.fallen)
  assert.equal(stepEnhanced(fired.state, 'l').ok, false)
})

test('paired portals deliver cargo through a forced clockwise exit and can push on exit', () => {
  const cargo = board('##__ ##__ ##__ ##__ ##__ ##__', '##__ __@1 __$H tR__ ____ ##__',
    '##__ ____ ____ tR__ .H__ ##__', '##__ ##__ ##__ ##__ ##__ ##__')
  const move = stepEnhanced(cargo, 'R')
  assert.ok(isEnhancedSolved(move.state))
  assert.ok(move.events.some(e => e.via === 'portal' && e.object === '$H'))
  const turn = board('##__ ##__ ##__ ##__ ##__ ##__', '##__ __@1 tR__ .H$H ____ ##__',
    '##__ ____ ____ tR__ ##__ ##__', '##__ ____ ____ ____ ____ ##__')
  assert.equal(play(turn, 'R').objects[21], '@1')
  const pushing = board('__@1 tR__ ____ tR__ __$H .H__')
  assert.ok(isEnhancedSolved(play(pushing, 'R')))
})

test('search limits, noninitial positions and route verification are distinct from exhausted search', () => {
  const state = board('__@1 ____ __$H .H__')
  assert.equal(solveEnhancedWarehouse(state, { maxStates: 0 }).status, 'limit')
  assert.equal(solveEnhancedWarehouse(state, { signal: AbortSignal.abort() }).status, 'limit')
  assert.equal(solveEnhancedWarehouse(board('__$H __@1 .H__')).status, 'unsolvable')
  assert.equal(solveEnhancedWarehouse(state, { reference: 'L' }).actions, 'RR')
  assert.equal(solveEnhancedWarehouse(state, { reference: 'RRL' }).actions, 'RR')
  assert.deepEqual(solveEnhancedWarehouse(play(state, 'R'), { reference: 'RR', initial: state }), { status: 'solved', actions: 'R', expanded: 0 })
  assert.equal(solveEnhancedWarehouse(play(state, 'RR')).actions, '')
})

test('portal and fragile-floor routes replay from initial and current positions', () => {
  const portal = board('____ ##__ ##__ ##__ ##__ ##__', '##__ ##__ ____ ____ ____ ##__', '##__ __@1 __$H tR__ .H__ ##__',
    '##__ ____ __$C tR__ .C__ ##__', '##__ ##__ ____ ____ ##__ ##__', '____ ##__ ##__ ##__ ##__ ____')
  assert.equal(solve(portal).final.steps, 14)
  const fragile = board('____ ____ ____ ##__ ##__ ##__ ##__ ##__', '##__ ##__ ##__ ##__ ____ ____ __@2 ##__',
    '##__ ____ 00__ 00__ 00__ 00$X ____ ##__', '##__ ____ ##__ .C$H .H$C ##__ ____ ##__',
    '##__ ____ 00$X 00__ 00__ 00__ ____ ##__', '##__ __@1 ____ ____ ##__ ##__ ##__ ##__', '##__ ##__ ##__ ##__ ##__ ____ ____ ____')
  const first = solve(fragile)
  assert.equal(first.final.steps, 44)
  const middle = play(fragile, first.actions.slice(0, -4))
  assert.equal(solve(middle).final.steps, 44)
})

test('two people can work on opposite sides of magnets and switch the lever above a rail box', () => {
  const state = board('____ ____ ____ ##__ ##p^ ##__ ____ ____ ____', '##__ ##__ ##__ ##__ .H__ ##__ ____ ____ ____',
    '##__ __@1 ____ ____ .C__ ##__ ##__ ##__ ____', '##__ ##__ ____ c^__ ____ c>__ ____ ##__ ____',
    '____ ##__ ____ |>$H ____ __$C ____ ##__ ____', '____ ##__ ____ cv__ ##__ c<__ ____ ##__ ##__',
    '____ ##__ ____ ____ ____ ____ ____ __@2 ##__', '____ ##__ ____ ##__ ##__ ##__ ##__ ##__ ##__',
    '____ ##__ ##__ ##__ ____ ____ ____ ____ ____')
  const r = solve(state)
  assert.equal(r.final.steps, 192)
  assert.equal(r.final.pushes, 45)
  assert.ok(r.actions.includes('S') && /[udlr]/.test(r.actions))
})

test('program uses live doors, exposes both workers, and spends no turn switching workers', () => {
  const level = programLevel(board('__@1 bH__ ##__ ##__ ##__', '__@2 __$H dH__ .H__ ##__'))
  const result = runProgram({ ...level, turnLimit: 3 }, [
    'move("right")', 'm = read_map()', 'if m["enhanced"]["cells"][1][2] == "eH__":',
    '    move("swap")', 'move("right")', 'move("right")', 'move("swap")', 'm = read_map()',
  ].join('\n'))
  assert.ok(result.won, JSON.stringify(result.issue))
  assert.equal(result.final.turn, 3)
  assert.equal(result.final.enhanced?.active, 1)
  assert.equal(result.frames[0].state.enhanced?.objects[5], '@2')
  const map = result.frames.at(-1)!.value as { enhanced: { players: number[][]; steps: number; pushes: number; states: string[] } }
  assert.deepEqual(map.enhanced.players, [[1, 0], [2, 1]])
  assert.equal(map.enhanced.steps, 3)
  assert.equal(map.enhanced.pushes, 2)
  assert.equal(map.enhanced.states[0][1], '+')
})

test('program nudges the lever, rejects a frozen crate and diagnoses last-player falls', () => {
  const level = programLevel(board('____ ____ cv__ ____', '##p^ __@1 __$H .H__'))
  assert.equal(runProgram(level, 'move("right")').issue?.code, 'enhancedBlocked')
  assert.equal(runProgram(level, 'move("swap")').issue?.code, 'enhancedSwap')
  assert.equal(runProgram(level, 'move("nudge_up")').issue?.code, 'enhancedNudge')
  const game = runProgram({ ...level, turnLimit: 1 }, 'move("nudge_left")\nmove("right")')
  assert.ok(game.won)
  assert.deepEqual(game.frames.map(f => f.state.turn), [0, 1])
  const fallen = runProgram(programLevel(board('__@1 OO__ __$H .H__')), 'move("right")')
  assert.equal(fallen.issue?.code, 'enhancedFallen')
  assert.equal(fallen.final.turn, 1)
  assert.deepEqual(fallen.final.player, { x: 1, y: 0 })
})

test('program distinguishes green and purple cargo, including when both are parked on the wrong bays', () => {
  const level = programLevel(board('__@1 .C$S .S$C'))
  const result = runProgram(level, 'm = read_map()')
  assert.ok(!result.won)
  assert.deepEqual(result.failure?.gaps, [{ type: 'parkBoxes', remaining: 2 }])
  const map = result.frames[0].value as { box_suits: string[]; target_suits: string[]; box_colors: string[] }
  assert.deepEqual(map.box_suits, ['S', 'C'])
  assert.deepEqual(map.target_suits, ['C', 'S'])
  assert.deepEqual(map.box_colors, ['purple', 'green'])
})
