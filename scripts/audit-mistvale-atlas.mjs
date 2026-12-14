// Exercise the actual authored atlas, including the economics, fog and world
// initializers. A second, trusted source folder can supply old autosaves.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
const {values}=parseArgs({options:{baseline:{type:'string'},advance:{type:'boolean'},json:{type:'boolean'}}})
const files=['campaign','tide-early','tide-middle','tide-finale','grove','forge','sky','dusk',
  'dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units','creatures','abilities','heroes',
  'studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy',
  'tactics','engine','operations','chronicles','tide','tide-ai','wild','missions','stories','library',
  'transport','domains','world','fog-chapters','fog']
async function load(dir){
  globalThis.MV={}
  for(const id of files)await import(pathToFileURL(resolve(dir,id+'.js')).href)
  return globalThis.MV
}
const old=values.baseline?await load(values.baseline):null
if(values.advance&&!old)throw Error('--advance requires a previous --baseline source tree')
const M=await load('games/mistvale')
const books=['classic','dusk','grove','forge','tide','sky']
const start=(m,b,i,d)=>b==='classic'?m.startClassic(i,d,2026):b==='tide'?m.startTide(i,d,2026):m.startBook(b,i,d,2026)
const key=p=>[p.z??0,p.y,p.x].join('/')
const all=m=>[...m.spawns,...(m.waves??[]).flatMap(w=>w.spawns)]
// A geometry check for access from the home keep, before traffic, fog or
// objectives close a route. Water is included only in the second pass.
function flood(map,water){
  const tiles=p=>map.layers[p.z??0]?.tiles[p.y]?.[p.x]
  const gates=new Map()
  for(const {a,b} of map.portals??[])for(const [u,v] of [[a,b],[b,a]])gates.set(key(u),v)
  const visited=new Set(),pending=[map.spawns.find(u=>!u.side&&u.type==='leader')]
  for(const p of pending){
    const k=key(p)
    if(visited.has(k))continue
    const code=tiles(p)
    if(!code||code==='m'||code==='w'&&(!water||p.z===1))continue
    visited.add(k)
    pending.push(...M.neighbors(p.x,p.y,p.z))
    if(gates.has(k))pending.push(gates.get(k))
  }
  return visited
}
const result=[],warnings=[]
let oldSaves=0,landings=0,links=0
function checkOld(game,label){
  const reloaded=JSON.parse(JSON.stringify(game))
  assert.ok(old.valid(reloaded),label+' invalid in its own engine')
  oldSaves++
  if(!M.valid(reloaded))warnings.push(label+' cannot resume')
}
const deployed=[new Set(),new Set()]
for(const book of books)for(let i=0;i<12;i++){
  const label=book+' '+(i+1)
  for(const difficulty of [0,1,2]){
    const game=start(M,book,i,difficulty)
    assert.ok(M.valid(JSON.parse(JSON.stringify(game))),label+' illegal starting state at '+difficulty)
    const before=old&&start(old,book,i,difficulty)
    if(before)checkOld(before,label+' old save '+difficulty)
    if(values.advance){
      const replay=structuredClone(before)
      const orders={style:'balanced',focus:0,heroMode:'full'}
      for(let n=0;replay.round===1&&replay.phase==='playing';n++){
        assert.ok(n<500,label+' baseline stalled')
        const action=old.ai(replay,replay.side?undefined:orders)
        assert.ok(old.act(replay,action),label+' baseline rejected an opening order')
      }
      checkOld(replay,label+' old first turn '+difficulty)
    }
    for(const u of all(M.mapOf(game))){
      landings++
      if(!M.canStand(game,u,u))warnings.push(label+' illegal landing '+key(u)+' '+u.type+' difficulty '+difficulty)
    }
    if(difficulty!==1)continue
    const map=M.mapOf(game),original=old?.mapOf(before)
    const sites=[...(map.landmarks??[]),...(map.beacons??[]),...(map.portals??[]).flatMap(g=>[g.a,g.b])]
    links+=sites.length
    const dry=flood(map,false),wet=flood(map,true)
    for(const p of sites)if(!wet.has(key(p)))warnings.push(label+' landmark '+key(p))
    const units=all(map)
    for(const u of units){
      if(M.specialistUnits.includes(u.type))deployed[+!!u.side].add(u.type)
    }
    const count=side=>map.spawns.filter(u=>!!u.side===!!side).length
    const picks=side=>[...new Set(units.filter(u=>!!u.side===!!side&&M.specialistUnits.includes(u.type)).map(u=>M.stats(u).name.zh))].join('、')
    const changed=original&&JSON.stringify(all(original))!==JSON.stringify(units)
    let terrain=0
    if(original)for(const l of map.layers)for(const [y,line] of l.tiles.entries()){
      for(let x=0;x<line.length;x++)if(original.layers[l.z]?.tiles[y]?.[x]!==line[x])terrain++
    }
    result.push({book,n:i+1,title:map.title.zh,home:count(0),away:count(1),friendly:picks(0),enemy:picks(1),
      changed,terrain,waterRoutes:sites.filter(p=>!dry.has(key(p))).length})
  }
}
for(const [side,set] of deployed.entries())for(const type of M.specialistUnits)if(!set.has(type))warnings.push('no '+type+' on side '+side)
const report={oldSaves,landings,links,maps:result.length,starts:result.length*3,changed:result.filter(r=>r.changed).length,
  terrain:result.filter(r=>r.terrain).length,rosters:deployed.map(set=>[...set].sort()),warnings}
if(values.json)console.log(JSON.stringify({report,result},null,2))
else{console.table(result);console.log(report)}
if(warnings.length)process.exitCode=1
