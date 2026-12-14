import test from 'node:test'
import assert from 'node:assert/strict'
for(const f of ['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog','ehp-armor','ehp-potential'])await import('../games/mistvale/'+f+'.js')
const M=globalThis.MV

const point=(x,y)=>({x,y,z:0})
const spawn=(s,side,type,x,y,extra={})=>M.spawn(s,{side,type,...point(x,y),...extra})
function field(cells=[]){
  const tiles=Array.from({length:10},()=>Array(12).fill('.'))
  for(const [x,y,code] of cells)tiles[y][x]=code
  const layer={w:12,h:10,z:0,tiles:tiles.map(row=>row.join(''))}
  const map={...layer,layers:[layer],mission:'commander',gold:[0,0],limit:12,portals:[],loot:[],
    treasure:{...point(11,9),item:'phoenix'},recruits:[],veterans:[],spawns:[]}
  return M.newGame(M.chapters.push(map)-1,2026)
}

function potential(s,side=0,turns=8){
  const own=s.units.filter(u=>u.side===side),foes=s.units.filter(u=>u.side!==side)
  const mix=M.ehpMix(s,own),other=M.ehpMix(s,foes)
  const armor=new Map(s.units.map(u=>[u,M.ehpArmor(s,u,u.side===side?other:mix)]))
  return M.ehpPotential(s,side,{own,foes,map:M.mapOf(s),turns,armor:u=>armor.get(u)})
}

test('future threat excludes the current activation, respects a spent action and terminal boards',()=>{
  const s=field(),u=spawn(s,0,'infantry',4,4)
  assert.equal(potential(s),0)
  spawn(s,1,'rider',4,5)
  assert.equal(potential(s,0,1),0)
  const ready=potential(s)
  u.acted=true
  assert.ok(ready>potential(s)&&potential(s)>0)
  s.phase='won'
  assert.equal(potential(s),0)
})

test('a closed pass blocks melee, an open route, movement budget and portals change access',()=>{
  const wall=Array.from({length:10},(_,y)=>[5,y,'m'])
  const s=field(wall),u=spawn(s,0,'infantry',4,4),v=spawn(s,1,'infantry',6,4)
  assert.equal(potential(s),0)
  const map=M.mapOf(s)
  map.layers[1]={...map.layers[0],z:1}
  Object.assign(v,{x:4,y:6,z:1})
  assert.equal(potential(s),0)
  map.portals.push({a:point(4,5),b:{x:4,y:5,z:1},kind:'cave'})
  assert.ok(potential(s)>0)
  const t=field(wall.slice(1))
  spawn(t,0,'infantry',4,4)
  spawn(t,1,'infantry',6,4)
  assert.ok(potential(t)>0)
  const close=field(),soldier=spawn(close,0,'infantry',2,5)
  spawn(close,1,'rider',9,5)
  soldier.acted=true
  assert.equal(potential(close,0,2),0)
  assert.ok(potential(close,0,3)>0)
  const far=potential(close)
  soldier.x=7
  assert.ok(potential(close)>far)
})

test('the projected exchange responds to terrain, promotion, training and the day cycle',()=>{
  const bow=(land,round=1)=>{
    const s=field([[4,3,land]])
    const u=spawn(s,0,'archer',4,3)
    spawn(s,1,'rider',4,5,{branch:1})
    s.round=round
    return {s,u}
  }
  const {s,u}=bow('.'),plain=potential(s)
  assert.ok(potential(bow('h').s)>plain)
  assert.ok(potential(bow('.',2).s)<plain)
  u.training={skill:'focus'}
  assert.ok(potential(s)>plain)
  delete u.training
  u.xp=M.stats(u).xp
  assert.ok(potential(s)>plain)
  assert.ok(M.act(s,{kind:'promote',id:u.id,branch:1}))
  assert.ok(potential(s)>plain)
})

test('learned damage uses available SP and support needs a living ally',()=>{
  const s=field(),u=spawn(s,0,'infantry',4,4)
  spawn(s,1,'ironwall',4,5)
  const basic=potential(s)
  u.learned=['eclipse']
  assert.ok(potential(s)>basic)
  u.sp=0
  assert.equal(potential(s),basic)
  delete u.sp
  u.learned=['sunmantle']
  assert.equal(potential(s),basic)
  spawn(s,0,'archer',3,4)
  const trained=potential(s)
  delete u.learned
  assert.ok(trained>potential(s))
})

test('campaign forecasts are finite and consume neither saves nor combat randomness',()=>{
  for(const campaign of [undefined,'tide','grove','forge','sky','dusk']){
    for(let i=0;i<12;i++){
      const s=M.newGame(i,2026,[],{},undefined,undefined,1,3,campaign)
      if(s.fog)s.units=s.units.filter(u=>!u.side||M.explored(s,u))
      for(const k of ['seed','rng'])delete s[k]
      const before=structuredClone(s)
      for(const k of ['seed','rng'])Object.defineProperty(s,k,{get(){throw Error(k)}})
      for(const side of [0,1]){
        const potentialHP=potential(s,side)
        assert.ok(Number.isFinite(potentialHP)&&potentialHP>=0)
      }
      assert.deepEqual(s,before)
    }
  }
})
