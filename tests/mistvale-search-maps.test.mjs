import test from 'node:test'
import assert from 'node:assert/strict'
import {makeLesson} from '../scripts/mistvale-search-maps.mjs'
for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const chapters=M.chapters.slice()

test('one temporary slot preserves all original maps and replays the same seed',()=>{
  const before=JSON.stringify(chapters)
  const first=structuredClone(makeLesson(M,0))
  for(let i=1;i<=100;i++)makeLesson(M,i)
  assert.equal(M.chapters.length,chapters.length+1)
  assert.deepEqual(makeLesson(M,0),first)
  assert.equal(JSON.stringify(M.chapters.slice(0,chapters.length)),before)
  for(const [i,m] of chapters.entries())assert.equal(M.chapters[i],m)
  for(const bad of [-1,3.5,NaN,2**32])assert.throws(()=>makeLesson(M,bad))
})

function choices(s){
  const list=[]
  for(const u of s.units.filter(v=>!v.side&&!v.acted)){
    const rank=M.stats(u)
    for(const p of [u,...M.moves(s,u.id,true)]){
      const a={...u,x:p.x,y:p.y}
      for(const v of s.units.filter(v=>v.side)){
        if(!M.inReach(s,a,v,rank.reach))continue
        for(const [i,w] of rank.attacks.entries())if(M.distance(p,v)<=w.reach)
          list.push({id:u.id,target:v.id,p,attack:i})
      }
    }
  }
  return list
}
function execute(s,m){
  const {id,target,p,attack}=m
  const copy=structuredClone(s)
  if(p.cost)assert.ok(M.act(copy,{kind:'move',id,x:p.x,y:p.y,z:0}))
  const odds=M.preview(copy,id,target,attack)
  assert.ok(odds)
  const u=copy.units.find(v=>v.id===id),v=copy.units.find(v=>v.id===target)
  const chance=M.exchangeOdds(u,v,odds).kill
  assert.ok(M.act(copy,{kind:'attack',id,target,attack}))
  return chance
}

test('seeded exercises cover all 30 ordered faction matchups with legal tactical alternatives',()=>{
  const matchups=new Set(),tasks=new Set(),terrain=new Set(),sizes=new Set()
  for(let seed=0;seed<384;seed++){
    const {s,map,meta}=makeLesson(M,seed)
    assert.equal(M.mapOf(s),map)
    assert.equal(map.mission,'commander')
    assert.ok(map.w>=5&&map.w<=7&&map.h>=4&&map.h<=6)
    assert.equal(s.eco,undefined)
    assert.equal(map.loot.length,0)
    assert.equal(M.recruitTypes(s).length,0)
    assert.equal(new Set(s.units.map(M.villageKey)).size,s.units.length)
    for(const side of [0,1]){
      const army=s.units.filter(v=>v.side===side)
      assert.equal(army.filter(v=>v.type==='leader').length,1)
      assert.ok(army.length>=1&&army.length<=3)
      for(const u of army){
        assert.equal(M.clanOf(u),side?meta.enemyRace:meta.race)
        assert.ok(M.canStand(s,u,u)&&u.hp>0&&u.hp<=M.stats(u).hp)
        assert.equal(u.mp,u.acted?0:M.stats(u).mp)
        if(side)assert.ok(!u.acted)
      }
    }
    matchups.add(meta.race+','+meta.enemyRace)
    tasks.add(meta.task)
    terrain.add(meta.terrain)
    sizes.add(map.w+','+map.h)
    const candidates=choices(s)
    assert.ok(new Set(candidates.map(m=>m.id+'@'+M.villageKey(m.p))).size>=2)
    if(meta.task==='finish'){
      assert.equal(s.round,map.limit)
      assert.equal(s.units.filter(v=>!v.side&&!v.acted).length,1)
      const enemy=s.units.find(v=>v.side&&v.type==='leader')
      const rates=candidates.filter(m=>m.target===enemy.id).map(m=>execute(s,m))
      assert.ok(Math.max(...rates)-Math.min(...rates)>.04)
    }else execute(s,candidates.at(-1))
    if(meta.task==='screen'){
      const [lord,guard]=s.units.filter(v=>!v.side)
      const archer=s.units.filter(v=>v.side)[1]
      assert.ok(M.inReach(s,archer,lord))
      assert.ok(M.stats(archer).attacks.some(a=>a.reach>=2&&!a.magic))
      assert.ok(M.moves(s,guard.id,true).some(p=>M.canScreen(archer,lord,{...guard,...p})))
    }
    if(meta.task==='bridge')assert.equal(map.tiles.join('').split('b').length,2)
    if(meta.task==='heights')assert.ok(map.tiles.join('').includes('h'))
  }
  assert.deepEqual([matchups.size,tasks.size,terrain.size,sizes.size],[30,7,6,9])
})
