import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {M} from '../scripts/mistvale-ehp-runtime.mjs'
for(const name of ['dusk','dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','chronicles'])await import('../games/mistvale/'+name+'.js')
const expedition=extra=>M.createExpedition({seed:74,mode:'city',sides:2,project:'trade',race:0,frontier:'all',...extra})
const fresh=()=>M.newGame(0,2026)

const seen=new Set(),operations=new Set(),neutral=[]
function step(s,a){
  const snapshot=structuredClone(s),input=structuredClone(a)
  const key=[a.kind,a.op].filter(Boolean).join('.')
  const result=M.ehpAction(s,a,1)
  assert.deepEqual(s,snapshot,key)
  assert.deepEqual(a,input,key)
  assert.ok(result,JSON.stringify(a))
  const {before,after,delta}=result
  assert.deepEqual(before,M.ehpBoard(s).teams)
  for(const batch of [before,after,delta])assert.equal(batch.length,s.gold.length,key)
  for(const i of s.gold.keys())for(const k of ['hp','actual','potential']){
    assert.ok(Number.isFinite(delta[i][k]),key)
    assert.ok(before[i][k]>=0&&after[i][k]>=0,key)
    assert.equal(delta[i][k],after[i][k]-before[i][k],key)
  }
  assert.ok(M.act(s,a),JSON.stringify(a))
  assert.ok(M.valid(s),key)
  // These three fixtures draw from random streams. The live result can differ
  // from the sampled outcome, even for a single legal input.
  if(!['attack','encounter','hireHero'].includes(a.kind)&&!s.fog)assert.deepEqual(after,M.ehpBoard(s).teams,key)
  seen.add(a.kind)
  if(a.op)operations.add(key)
  if(delta.every(row=>Object.values(row).every(x=>Math.abs(x)<1e-8)))neutral.push([key,a.type].filter(Boolean).join('.'))
  return result
}
function funded(s=fresh()){
  s.gold[0]=500
  for(const type in M.ecoStock(s))M.ecoStock(s)[type]=500
  return s
}
function beside(s,p){
  const u=s.units[0]
  const from=M.neighbors(p.x,p.y,p.z).find(q=>M.canStand(s,q,u)&&!M.wildAt(s,q)&&
    !s.units.some(v=>!M.distance(q,v))&&'.frh'.includes(M.atLayer(s,q.z).tiles[q.y][q.x]))
  assert.ok(from)
  Object.assign(u,from)
}
function capture(s,{x,y,z}){
  beside(s,{x,y,z})
  step(s,{kind:'move',id:1,x,y,z})
}

function economy(){
  const s=funded()
  const econ=(op,type,rest)=>step(s,{kind:'economy',op,type,...rest})
  const market=fresh()
  for(const op of ['buy','sell'])step(market,{kind:'economy',op,type:'wood',amount:1})
  econ('build','forge')
  econ('upgrade','forge',{branch:1,index:M.economy.plotIndex(s,'forge')})
  econ('craft','cloak')
  econ('build','academy')
  econ('train','vigor',{id:2})
  econ('capital','citadel')
  econ('heritage',M.heritagePlan(s).type)
  const city=funded(expedition())
  step(city,{kind:'economy',op:'build',type:'mill'})
  step(city,{kind:'economy',op:'project',type:'trade'})
  const village=M.townSites(s).find(p=>p.kind==='village')
  capture(s,village)
  econ('fortify','village',{x:village.x,y:village.y,z:village.z})
}

function army(){
  const s=funded()
  step(s,{kind:'economy',op:'build',type:'hall'})
  step(s,{kind:'hireHero',hero:'odan'})
  step(s,{kind:'recruit',type:'infantry',...M.recruitCells(s)[0]})
  for(let i=0;i<2;i++)step(s,{kind:'levelHero',id:1,method:'resources'})
  step(s,{kind:'talent',id:1,talent:'strength'})
  step(s,{kind:'learn',id:1,skill:'impact'})
  step(s,{kind:'bond',id:1,type:'infantry',branch:0})
  s.units[1].xp=M.stats(s.units[1]).xp
  step(s,{kind:'promote',id:2,branch:1})
  Object.assign(s.bag,{prism:1,potion:1})
  s.units[1].hp-=15
  assert.ok(step(s,{kind:'use',id:2,item:'potion'}).delta[0].hp>0)
  const equipped=step(s,{kind:'equip',id:3,item:'prism'})
  const removed=step(s,{kind:'unequip',id:3})
  assert.deepEqual(removed.after,equipped.before)
  step(s,{kind:'autoEquip',scope:'all'})
}

function dusk(){
  const s=M.startBook('dusk',0,1,2026)
  step(s,{kind:'move',id:3,x:8,y:3})
  step(s,{kind:'attack',id:3,target:M.targets(s,3)[0],attack:0})
  step(s,{kind:'recall',id:3})
  const steam=M.startBook('dusk',3,1,2027)
  for(let i=0;i<120&&steam.quest.steam<2;i++)
    assert.ok(M.act(steam,M.ai(steam,steam.side?undefined:{style:'balanced',focus:0,heroMode:'full'})))
  const {mission}=step(steam,{kind:'dial',dir:1})
  assert.equal(mission.before.steam-mission.after.steam,1)
  assert.ok(Number.isFinite(mission.after.moves))
}

function travel(){
  const cave=M.startClassic(4,1,2026)
  Object.assign(cave.units[2],M.mapOf(cave).portals[0].a)
  step(cave,{kind:'travel',id:3})
  for(const dock of [0,1]){
    const s=funded(expedition())
    const {x,y,z,kind}=M.mapOf(s).docks[dock]
    Object.assign(s.units[2],{x,y,z})
    step(s,{kind:'transport',op:kind,id:3,dock})
    if(kind==='air')for(const op of ['land','launch'])step(s,{kind:'transport',op,id:3})
  }
  const s=funded(expedition({frontier:'sanctums'}))
  capture(s,M.mapOf(s).sanctums[0])
  step(s,{kind:'domain',index:0,branch:1,level:2})
}

function battle(){
  step(expedition(),{kind:'order',order:'ward',id:1})
  const s=fresh()
  step(s,{kind:'skill',id:1,target:2,skill:'rally'})
  step(s,{kind:'end'})
  const w=fresh()
  beside(w,M.wildUnits(w)[0])
  step(w,{kind:'encounter',id:1,den:0,attack:0})
}

function puzzles(){
  const s=M.createExpedition({mode:'puzzle',seed:444,puzzles:3})
  const p=M.mapOf(s).puzzles[0]
  for(let i=0;i<35&&!s.puzzles[0].active;i++)assert.ok(M.act(s,M.puzzleAI(s)??{kind:'end'}))
  const command=(op,data)=>step(s,{kind:'puzzle',op,puzzle:p.id,...data})
  command('hint')
  const {mission}=command('change',M.puzzleNext(p,p.start))
  assert.ok(mission.after.moves<mission.before.moves)
  command('undo')
  command('change',M.puzzleNext(p,p.start))
  command('reset')
}

test('invalid commands have no projection and cannot spend resources',()=>{
  const s=fresh(),before=structuredClone(s)
  for(const a of [{kind:'unknown'},{kind:'attack',id:1,target:1,attack:0},{kind:'use',id:1,item:'unknown'}])
    assert.equal(M.ehpAction(s,a,1),null)
  assert.deepEqual(s,before)
})
test('all engine commands have exercised real, saveable transitions',t=>{
  economy()
  army()
  dusk()
  travel()
  battle()
  puzzles()
  const fog=expedition({fog:'all',sides:3})
  const visible=M.strategyView(fog).units
  const hidden=fog.units.find(u=>!visible.some(v=>v.id===u.id))
  assert.ok(hidden)
  assert.equal(M.ehpAction(fog,{kind:'attack',id:1,target:hidden.id,attack:0},1),null)
  const ward=step(fog,{kind:'order',order:'ward',id:1})
  assert.equal(ward.partial,true)
  assert.deepEqual(ward.before.map(v=>v.hp===0),[false,true,true])

  const src=readFileSync(new URL('../games/mistvale/engine.js',import.meta.url),'utf8')
  const kinds=[...src.slice(src.indexOf("case 'transport'")).matchAll(/case '([a-zA-Z]+)':/g)].map(m=>m[1])
  assert.deepEqual([...seen].sort(),kinds.sort())
  for(const op of ['build','upgrade','capital','heritage','craft','train','buy','sell','fortify','project'])
    assert.ok(operations.has('economy.'+op),op)
  for(const op of ['air','ship','land','launch'])assert.ok(operations.has('transport.'+op),op)
  t.diagnostic('Unchanged military estimates in these fixtures: '+[...new Set(neutral)].join(', '))
})
