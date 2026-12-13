import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import assert from 'node:assert/strict'
for (const file of ['campaign', 'units', 'creatures', 'abilities', 'heroes', 'studies',
  'items', 'scenarios', 'expeditions', 'puzzles', 'economy', 'tactics', 'engine',
  'operations', 'wild', 'missions', 'stories']) await import('../games/mistvale/' + file + '.js')

const M = globalThis.MV
const key = M.villageKey
const pos = ({x,y,z}) => ({x,y,z})
const lord = s => s.units.find(u => !u.side && u.type === 'leader')
function finish(s, count = 180) {
  const actions = []
  assert.ok(M.valid(s))
  while (s.phase === 'playing' && count-- > 0) {
    const action = M.ai(s, s.side ? undefined : {style:'balanced', heroMode:'manual'})
    actions.push(action)
    assert.ok(M.act(s,action), JSON.stringify(action))
    assert.ok(M.valid(JSON.parse(JSON.stringify(s))), JSON.stringify(action))
  }
  assert.equal(s.phase, 'won', JSON.stringify(M.progress(s)))
  return actions
}

test('a friendly blocker makes room for the main campaign courier after a mid-chapter takeover', () => {
  const s = M.newGame(3,2026)
  // The last wave has passed. Only the dispatch, not further combat, is needed.
  s.round = 7
  const [a,b] = M.mapOf(s).landmarks
  const [chief, runner, blocker] = s.units
  Object.assign(runner, pos(a))
  Object.assign(blocker, pos(b))
  s.units = [chief, runner, blocker]
  s.dispatch = {step:1, carrier:runner.id}
  const actions = finish(s)
  const leave = actions.findIndex(c => c.kind === 'move' && c.id === blocker.id)
  const enter = actions.findIndex(c => c.kind === 'move' && c.id === runner.id && key(c) === key(b))
  assert.ok(leave >= 0 && enter > leave)
  assert.deepEqual(s.dispatch, {step:3, carrier:runner.id})
})

for(const legacy of [true,false])test('the sky chord can rebuild its '+(legacy?'old trio':'duet')+' after all rivals fall', () => {
  const s = M.newGame(7,2026)
  if(legacy)delete s.fieldwork
  s.round = 7
  s.units = [lord(s)]
  assert.ok(M.recruitCells(s).length)
  const actions = finish(s)
  assert.equal(actions.filter(c => c.kind === 'recruit').length, legacy?2:1)
  assert.equal(s.resonance, 2)
  assert.equal(s.units.length, legacy?3:2)
})

test('a lone commander in a second-atlas save can leave the keep to finish occupations once the fighting is over', () => {
  for (const chapter of [1,5,6,9]) {
    const s = M.newGame(chapter-1,2026,[],undefined,undefined,undefined,1,2)
    const waves = M.mapOf(s).waves ?? []
    s.round = 1 + Math.max(0,...waves.map(w => w.round))
    s.units = [lord(s)]
    const actions = finish(s)
    assert.ok(actions.some(c => c.kind === 'move' && c.id === lord(s).id))
    if (chapter === 5) assert.ok(actions.some(c => c.kind === 'travel'))
  }
})

test('a winning village garrison holds its flag through the enemy response', () => {
  const s = M.newGame(8,2026,[],undefined,undefined,undefined,1,2)
  const {landmarks,required} = M.mapOf(s)
  const open = landmarks.filter(p => !M.wildAt(s,p)).slice(0,required)
  s.units = s.units.filter(u => !open.some(p => key(p) === key(u)))
  const defender = s.units.find(u => !u.side && u.type !== 'leader')
  Object.assign(defender,pos(landmarks[0]))
  for (const p of open.slice(0,-1)) s.villages[key(p)] = 0
  assert.ok(M.valid(s))
  assert.equal(M.operationReserved(s,defender),false)
  s.villages[key(open.at(-1))] = 0
  assert.equal(M.operationReserved(s,defender),true)
  assert.equal(M.operationReserved(s,lord(s)),false)
  for(let n=0; !s.side && n<90; n++){
    const cmd=M.ai(s,{heroMode:'manual'})
    assert.ok(M.act(s,cmd))
    assert.equal(key(defender),key(landmarks[0]))
  }
  assert.equal(s.side,1)
  assert.ok(M.valid(s))
})

test('the last survivor recovers buildings across realms when a project still lacks its prerequisite', () => {
  for (const project of ['trade','beacon','either']) {
    const s = M.newGame(0,253,[],undefined,M.scenario({mode:'city',sides:2,buildings:2,project,seed:253}),undefined,1,2)
    s.units = [lord(s)]
    Object.assign(lord(s),pos(M.mapOf(s).portals[0].b))
    for (const [i,p] of M.mapOf(s).economy.plots.entries()) {
      if (p.home === 0) s.eco.sites[i] = {type:p.type, side:['mill','quarry'].includes(p.type)?0:1, branch:0}
    }
    assert.equal(M.ecoCount(s,0), 2)
    assert.equal(M.projectLevel(s), 0)
    const actions = finish(s)
    assert.ok(actions.some(c => c.kind === 'travel'))
    assert.ok(M.ecoCount(s,0) > 2)
    assert.equal(M.projectLevel(s), 3)
  }
})

test('the warden uses nearby hero durability to choose a small watch without parking the army', () => {
  const s = M.createExpedition({mode:'war', sides:2, size:1, seed:984, difficulty:1, race:3})
  assert.ok(M.act(s,{kind:'economy', op:'build', type:'hall'}))
  const [{id}] = M.act(s,{kind:'hireHero', hero:'odan'})
  const chief = lord(s), odan = s.units.find(u => u.id === id)
  const archer = s.units.find(u => !u.side && u.type === 'archer')
  const smith = s.units.find(u => !u.side && u.type === 'smith')
  // Survivor IDs can all share a remainder after repeated recruitments.
  s.units = s.units.filter(u => u.side || [chief,odan,archer,smith].includes(u))
  archer.id = 16
  s.nextId = 17
  s.gold[0] = 0
  odan.acted = false
  odan.mp = M.stats(odan).mp
  assert.ok(M.valid(s))
  for (let n=0; !s.side && n<20; n++) {
    const cmd = M.ordersAI(s,{style:'warden'},()=>0)
    assert.ok(M.act(s,cmd))
    assert.ok(M.valid(s))
  }
  assert.ok(s.side)
  assert.ok(M.distance(odan,chief) <= 2)
  assert.ok(M.distance(archer,chief) > 2)
  assert.ok(M.distance(smith,chief) > 2)
})
