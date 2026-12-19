// Read-only post-hoc diagnosis. Count physical-seat orders, not forecast
// strikes or time spent in the controller. A shared round needs both logs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {schedule} from './mistvale-evolution-arena.mjs'
import {transfer} from './mistvale-evolution-sortie-transfer.mjs'

const kinds=['attack','hireHero','recruit']
export function commonTurns(ref,row){
  const {seat,config}=row.job
  assert.ok(seat>=0&&seat<config.sides)
  assert.deepEqual(ref.job,{...row.job,seat:-1})
  assert.equal(ref.combat,row.combat)
  assert.equal(ref.terrain,row.terrain)
  const logs=[ref,row].map(r=>r.orders.filter(([k])=>k===seat))
  const [a,b]=logs.map(log=>new Set(log.map(([,round])=>round).filter(r=>r>=15)))
  const shared=a.intersection(b)
  const count=predicate=>logs.map(log=>log.filter(([,r,order])=>predicate(r,order.kind)).length)
  return {seed:config.seed,sides:config.sides,round:row.trigger.round,turns:shared.size,
    early:count((r,k)=>r<=9&&k==='attack'),late:count((r,k)=>r>=15&&k==='attack'),
    ...Object.fromEntries(kinds.map(kind=>[kind,count((r,k)=>shared.has(r)&&k===kind)]))}
}

function describe(rows){
  const sum=f=>rows.reduce((n,r)=>n+f(r),0)
  const fields={}
  for(const k of [...kinds,'early','late']){
    const base=sum(r=>r[k][0]),candidate=sum(r=>r[k][1])
    fields[k]={base,candidate,delta:candidate-base}
  }
  const maps=Object.values(Object.groupBy(rows,r=>r.seed))
  const fewer=maps.filter(group=>group.reduce((n,r)=>n+r.attack[1]-r.attack[0],0)<0).length
  return {maps:maps.length,games:rows.length,turns:sum(r=>r.turns),fewer,...fields}
}

export async function followup(name='sortie-101'){
  // Verify frozen policies, game hashes, schedule, drift and transfer first.
  const {groups,panel}=await transfer(name,true)
  const dir=join(root,'training/mistvale/evolution-arena',name),book=read(join(dir,'summary.json'))
  assert.equal(panel,digest(book))
  assert.equal(groups.samePrefix.games,groups.all.games,'Unmatched command prefix')
  const rows=[],hashes=[]
  let ref
  for(const [id,job] of schedule(book.settings).entries()){
    const {key,hash,row}=packed(join(dir,'games',String(id).padStart(7,'0')+'.json.gz'))
    assert.equal(key,book.key)
    assert.equal(hash,digest(row))
    hashes.push(hash)
    assert.deepEqual(row.job,job)
    if(job.seat<0)ref=row
    else if(row.trigger)rows.push(commonTurns(ref,row))
    else{
      assert.deepEqual(row.orders,ref.orders,'Dormant game changed orders')
      assert.deepEqual(row.result,ref.result,'Dormant game changed outcome')
    }
  }
  assert.equal(digest(hashes),book.records)
  assert.equal(rows.length,groups.triggered?.games??0)
  return {games:groups.all.games,dormant:groups.dormant?.games??0,all:describe(rows),
    rounds:Object.entries(Object.groupBy(rows,r=>r.round)).map(([k,a])=>[Number(k),a.length]),
    bySides:[2,3,4].map(n=>describe(rows.filter(r=>r.sides===n)))}
}

if(import.meta.main){
  const {values:{name}}=parseArgs({options:{name:{type:'string'},verify:{type:'boolean'}}})
  const {games,dormant,all,rounds,bySides}=await followup(name)
  const fmt=x=>x.base+' → '+x.candidate+'（'+(x.delta>0?'+':'')+x.delta+'）'
  console.log('共 '+games+' 个同席位对照，未触发的 '+dormant+' 局整局指令和终局相同。')
  console.log('触发 '+all.games+' 局，触发前全席指令一致。'+rounds.map(([r,n])=>'第 '+r+' 回合 '+n+' 局').join('，'))
  console.log('触发组普通攻击，前 9 回合 '+fmt(all.early)+'，第 15 回合起 '+fmt(all.late))
  console.log('以下只计触发组第 15 回合起，基准和候选在该席位都有指令的同一回合。')
  console.table(['全部','双人','三方','四方'].map((组,i)=>{
    const t=[all,...bySides][i]
    return {组,地图:t.maps,席位样本:t.games,共有回合:t.turns,攻击:fmt(t.attack),
      雇英雄:fmt(t.hireHero),招募:fmt(t.recruit),攻击减少的地图:t.fewer}
  }))
}
