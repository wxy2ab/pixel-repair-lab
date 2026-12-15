import test from 'node:test'
import assert from 'node:assert/strict'
import {enabled} from '../scripts/mistvale-v13-fast.mjs'
import {surfaceMoves} from '../scripts/mistvale-v13-paths.mjs'
import {M} from '../scripts/mistvale-v12d-runtime.mjs'
import {rows,src} from '../scripts/mistvale-parallel.mjs'
const xyz=({x,y,z=0})=>({x,y,z})
const start=(race,size)=>M.createExpedition(M.scenario({
  seed:3710210+race+10*size,race,size,neutral:'off',frontier:'off',sides:2,
  mode:'war',victory:'leaders',difficulty:2,fog:'all',richness:2,length:1
}))

// Original routes() and canStand() remain untouched in the Node overlay.
function reference(s,u,safe){
  const dens=new Set(M.wildUnits(s).map(M.villageKey)),result=[]
  for(const p of M.routes(s,u).values()){
    if(!p.cost||!M.canStand(s,p,u)||dens.has(M.villageKey(p)))continue
    if(safe&&M.defensePreview(s,u,p)?.failed)continue
    const path=[]
    for(let step=p;step.prev;step=step.prev)path.push(xyz(step))
    result.push({...xyz(p),cost:p.cost,path:path.reverse()})
  }
  return result
}

test('All races keep legal destination order, costs and complete path order under fog',()=>{
  for(let race=0;race<6;race++)for(const size of [1,2,3,4]){
    const s=start(race,size)
    const u=s.units.find(v=>!v.side&&v.type==='leader')
    for(const type of M.rosterFor(race)){
      u.type=type
      u.branch=(race+size)%3
      u.mp=8
      const expected=reference(s,u,false)
      assert.deepEqual(surfaceMoves(M,s,u,false,false),expected)
      assert.deepEqual(M.moves(s,u.id),expected)
      if(enabled)assert.deepEqual(M.moves(s,u.id,false,true),expected.map(p=>({...p,path:[]})))
    }
  }
})

test('Blocked tiles, village stops, lethal forts, transit and changed ownership stay live',()=>{
  const s=start(4,3),u=s.units.find(v=>!v.side&&v.type==='leader')
  u.type='rider'
  u.hp=1
  u.mp=10
  const [p]=M.moves(s,u.id)
  const k=M.villageKey(p)
  const fort=s.eco.forts['0:'+k]={side:1,level:1}
  assert.ok(!M.moves(s,u.id,true).some(v=>M.villageKey(v)===k))
  for(const gear of ['phoenix','boots','prism']){
    u.gear=gear
    for(const side of [1,0]){
      fort.side=side
      for(const safe of [true,false])assert.deepEqual(surfaceMoves(M,s,u,safe,false),reference(s,u,safe))
    }
  }
  for(const id of ['nemi','sira']){
    s.hired=[id]
    assert.equal(surfaceMoves(M,s,u,false,false),undefined)
  }
  s.hired=[]
  for(const key of ['domains','shifts','campaign'])
    assert.equal(surfaceMoves(M,{...s,[key]:{}},u,false,false),undefined)
  assert.equal(surfaceMoves(M,s,{...u,transport:{}},false,false),undefined)
})

test('Cached ordinary ranks track promotions, training changes and equipment swaps',()=>{
  const u={side:0,type:'archer',branch:0,training:{}}
  for(const branch of [0,1,2])for(const gear of ['prism','boots','keenlens','lamellar'])
    for(const skill of ['focus','flurry'])for(const temper of [false,true]){
      Object.assign(u,{gear,branch})
      Object.assign(u.training,{attribute:temper?'sight':'march',skill,temper,mastery:skill==='focus'?'bulwark':'pursuit'})
      // regent level one without bond has no stat bonus and bypasses the cache.
      const hero={id:'regent',level:1,xp:0,talents:{}}
      assert.deepEqual(M.stats(u),M.stats({...u,hero}))
    }
})

test('Micro maps separate village stops, water transit and aquatic landing in one corridor',()=>{
  const original=M.scenarioMap
  const tiles=['mmmmmmm','.vw....','mmmmmmm']
  const layer={tiles,w:7,h:3,z:0}
  const map={...layer,layers:[layer],portals:[]}
  M.scenarioMap=s=>s.chapter===999?map:original(s)
  try{
    const u={id:1,side:0,x:0,y:1,z:0,mp:7,hp:25,branch:0,type:'rider'}
    const s={side:0,chapter:999,phase:'playing',villages:{},units:[u]}
    const columns=()=>M.moves(s,1).map(p=>p.x)
    assert.deepEqual(columns(),[1])
    s.villages['1,1']=0
    assert.deepEqual(columns(),[1,3,4,5,6])
    assert.deepEqual(surfaceMoves(M,s,u,true,false),reference(s,u,true))
    u.type='reefbow'
    assert.deepEqual(columns(),[1,2,3,4,5,6])
    s.units.push({id:2,x:3,y:1,z:0,side:1})
    assert.deepEqual(columns(),[1,2])
    assert.deepEqual(surfaceMoves(M,s,u,false,false),reference(s,u,false))
  }finally{M.scenarioMap=original}
})

test('Benchmarked games retain the frozen V12.4 action hashes',()=>{
  const dir=new URL('../training/mistvale/',import.meta.url)
  const {games,summary}=JSON.parse(src(new URL('q-v13/speed/benchmark.json',dir)))
  const old=Object.fromEntries(['duel','multi'].map(name=>[name,rows(new URL('q-v12d/test-'+name+'.jsonl',dir))]))
  assert.deepEqual(new Set(games.map(g=>g.sides)),new Set([2,3,4]))
  assert.deepEqual(new Set(games.map(g=>g.fog)),new Set(['all','partial','off']))
  assert.equal(summary.games,games.length)
  assert.equal(summary.commands,games.reduce((sum,g)=>sum+g.commands,0))
  for(const g of games){
    const r=old[g.pool][g.index]
    assert.equal(g.actionsSHA256,r.actionsSHA256)
    assert.equal(g.seed,r.config.seed)
    assert.equal(g.seat,r.seat)
    assert.equal(g.commands,r.result.commands.reduce((a,b)=>a+b))
    assert.ok(g.baselineMs>0&&g.fastMs>0)
  }
})
