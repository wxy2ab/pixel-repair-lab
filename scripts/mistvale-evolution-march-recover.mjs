// Same fixed training cohort as the previous duty archive. Consolidate
// repeated victories by assignment, then by duration and casualties.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {choose} from './mistvale-evolution-duty-rescue.mjs'
import {trials as earlier} from './mistvale-evolution-duty-first-games.mjs'
import {trials as alternate} from './mistvale-evolution-duty-detour-games.mjs'
import {trials as wing} from './mistvale-evolution-duty-flank-games.mjs'
import {trials as march} from './mistvale-evolution-march-games.mjs'

const previous='7a941813ec089e815c5031e2904fd3f13a1556337f7ef3dab2dad26112ac52f1'
export function prior(){
  const {key,...r}=read(join(home,'recovery',previous,'summary.json'))
  assert.equal(key,previous)
  assert.equal(digest(r),key)
  assert.equal(r.remaining.length,64)
  assert.deepEqual(r.best.map(t=>t.id),r.recovered)
  return r
}
export function combine(source,extra){
  const all=[...source.best,...extra]
  const byId=Map.groupBy(all,t=>t.id)
  const best=source.ids.filter(id=>byId.has(id)).map(id=>byId.get(id).reduce(choose,null))
  assert.equal(best.length,byId.size)
  const recovered=best.map(t=>t.id)
  const remaining=source.ids.filter(id=>!byId.has(id))
  const added=source.remaining.filter(id=>byId.has(id))
  const improved=best.filter(t=>!added.includes(t.id)&&!source.best.includes(t)).map(t=>t.id)
  assert.equal(source.remaining.length,remaining.length+added.length)
  const {total,after:before}=source.training
  return {best,recovered,remaining,added,improved,training:{total,before,after:before+added.length}}
}
export function recover(verify=false){
  const old=prior(),ref=earlier.readTrial('hard','first')
  assert.deepEqual(ref.summary,old.receipts.first)
  assert.deepEqual(ref.jobs.map(t=>t.id),old.ids)
  const M=runtime(),restore=installKnownForts(M)
  const receipts={},extra=[]
  const inputs=[['second',alternate],['third',alternate],['march',march],['flank',wing]]
  try{
    for(const [mode,t] of inputs){
      const db=t.readTrial('hard',mode)
      assert.deepEqual(db.plan.tasks,ref.plan.tasks)
      assert.equal(db.plan.source,old.previous)
      assert.deepEqual(db.plan.model,ref.plan.model)
      const changes=[]
      for(const job of db.jobs){
        const {row,data}=t.unpack(job)
        const {id,j,players,seat,link,results:{control,trial:result}}=row
        assert.deepEqual(row,db.rows[j])
        assert.deepEqual(control,ref.rows[j].results.control)
        assert.equal(control.win,false)
        if(result.hash!==ref.rows[j].results.trial.hash)changes.push(id)
        if(!result.win)continue
        const {proof,base,file}=job
        const contacts=clashes(M,{proof,base:{...data,win:true}})
        const orders=data.events.map(({offset,round,stage,action})=>({offset,round,stage,action}))
        const offset=data.trace.findIndex((a,i)=>digest(a)!==digest(base.trace[i]??null))
        assert.ok(offset>=orders[0].offset)
        extra.push({id,seat,players,rival:proof.row.rival,mode,file:relative(root,file).replaceAll('\\','/'),
          link,terrain:data.terrain,combat:data.combat,base:base.hash,result,orders,
          contact:contacts.find(e=>e.actor===seat||e.defender===seat)??null,
          fork:{offset,before:base.trace[offset]??null,after:data.trace[offset]}})
      }
      receipts[mode]={summary:db.summary,changes}
    }
    const union=combine(old,extra)
    for(const w of union.best){
      const copy=packed(join(root,w.file))
      assert.equal(copy.link,w.link)
      assert.equal(copy.data.hash,w.result.hash)
      assert.equal(copy.data.result.winner,w.seat)
    }
    const body={revision:version([import.meta.url,'mistvale-evolution-duty-rescue.mjs']),previous,
      ids:old.ids,receipts,extra,...union}
    const key=digest(body),folder=join(home,'recovery',key)
    write(folder,'summary',{key,...body},verify)
    console.log(JSON.stringify({key,added:union.added,improved:union.improved,training:union.training,
      best:union.best.map(t=>[t.id,t.mode,t.result.rounds,t.result.losses]),
      arms:inputs.map(([k])=>[k,receipts[k].changes.length,receipts[k].summary.won])}))
    return {folder,body,key}
  }finally{restore()}
}
if(import.meta.main)recover(process.argv.includes('--verify'))
