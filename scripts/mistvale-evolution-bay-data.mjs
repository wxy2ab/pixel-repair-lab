// Use only unmodified observations at the first decision in round 1 or 4.
// Verify the preceding actual sequence, including all opponents' orders.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home as harbor,id} from './mistvale-evolution-harbor-games.mjs'
import {setup as family,additional} from './mistvale-evolution-harbor-family.mjs'
import {home,first,book,loadGame,names} from './mistvale-evolution-bay-complete.mjs'
import {observe,catalog,deferred} from './mistvale-evolution-bay-policy.mjs'
const revision=version([import.meta.url,'mistvale-evolution-bay-policy.mjs','mistvale-evolution-bay-complete.mjs',
  'mistvale-evolution-harbor-family.mjs','mistvale-evolution-known-forts.mjs'])
export const dir=join(home,'training',revision)
let parent
export function data(index){
  assert.ok(Number.isInteger(index)&&index>=43)
  if(index>=52){
    const db=book(index)
    return {maps:db.plan.maps,rows:db.complete,key:db.key,domain:db.plan.domain,weights:db.plan.weights,
      load:(map,seat,name)=>loadGame(db,map,seat,name)}
  }
  if(!parent){
    const f=family(),root=join(harbor,'league',f.plan.source)
    const rows=get(f.dir,'rows'),s=get(f.dir,'summary'),p=get(root,'plan')
    assert.deepEqual([f.key,s.key,s.hash,digest(p)],[first,first,digest(rows),f.plan.source])
    parent={f,root,rows,p}
  }
  const {f,root,rows,p}=parent
  const load=(map,seat,arm)=>{
    const extra=additional.includes(arm)
    const name=map.i+'-'+(arm==='base'?'all':seat)+'.json.gz'
    const a=packed(join(extra?f.dir:root,arm,name))
    const archived=arm==='base'?{map,arm,seat:null}:{map,seat,arm}
    const request=extra?digest([first,{map,seat,name:arm}]):digest([f.plan.source,archived,p.weights])
    assert.equal(a.request,request)
    assert.equal(a.link,digest([request,a.one,a.receipt]))
    return a
  }
  return {maps:p.maps.filter(t=>t.index===index),rows:rows.filter(t=>t.index===index),key:f.key,
    domain:f.plan.domain,weights:p.weights,load}
}
export function frames(M,map,game){
  const g=open(map.config),data=game.data
  const seen=Array.from({length:map.config.sides},()=>({}))
  try{
    assert.equal(data.combat,g.s.rng=g.s.rng>>>0)
    assert.equal(data.terrain,digest(M.mapOf(g.view()).tiles))
    for(const [offset,[seat,round,action]] of data.trace.entries()){
      if(round>4)break
      assert.deepEqual([g.side,g.s.round],[seat,round])
      const row=seen[seat]
      if((round===1||round===4)&&!row[round]){
        const v=g.view()
        v.config.seed=0
        const x=observe(M,v)
        row[round]={x,offset,hash:digest(data.trace.slice(0,offset))}
      }
      g.act(action)
    }
    assert.ok(seen.every(t=>t[1]?.x))
    return seen
  }finally{g.dispose()}
}
function group(M,db,map){
  const base=db.load(map,null,'base'),sample=frames(M,map,base.one)
  return db.rows.filter(r=>r.i===map.i).map(t=>{
    const {i,index,seat,players,results,links,repairs,combat}=t
    const one=sample[seat][1],four=sample[seat][4]
    for(const name of ['base',...names]){
      const v=name==='base'?base:db.load(map,seat,name),a=v.one.data
      assert.deepEqual([links[name],a.combat,a.terrain,terminal(a,seat),a.repairs.filter(r=>r.seat===seat).length],
        [v.link,combat,map.terrain,results[name],repairs[name]])
      const expected=deferred.includes(name)?four:one
      if(!expected)assert.equal(a.hash,base.one.data.hash)
      else{
        assert.equal(digest(a.trace.slice(0,expected.offset)),expected.hash,'Divergent prefix '+id(t)+'/'+name)
        assert.deepEqual(a.trace[expected.offset].slice(0,2),[seat,deferred.includes(name)?4:1])
      }
    }
    return {i,index,seat,players,results,links,repairs,terrain:map.terrain,one:one.x,four:four?.x??null}
  })
}
export function load(index){
  const b=get(dir,'batch-'+index)
  assert.equal(b.revision,revision)
  assert.equal(b.hash,digest(b.rows))
  assert.ok(b.rows.length===18&&b.rows.every(t=>t.index===index))
  return b
}
export function extract(M,index,verify=false){
  const name='batch-'+index
  if(!verify&&existsSync(join(dir,name+'.json')))return load(index)
  const db=data(index)
  assert.deepEqual(names,catalog)
  const rows=db.maps.flatMap(m=>group(M,db,m))
  assert.deepEqual(rows.map(id),db.rows.map(id))
  const record={revision,index,domain:db.domain,weights:db.weights,key:db.key,hash:digest(rows),rows}
  write(dir,name,record,verify)
  return record
}
export function run(first,last,verify=false){
  const M=native()
  installKnownForts(M)
  assert.ok(last>=first)
  for(let i=first;i<=last;i++){
    const t=extract(M,i,verify)
    console.log(JSON.stringify({revision,index:i,hash:t.hash,late:t.rows.filter(r=>r.four).length}))
  }
}
if(import.meta.main)run(Number(process.argv[2]??43),Number(process.argv[3]??63),process.argv.includes('--verify'))
