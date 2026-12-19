// Verify the first deviation and actual HP changes of confirmed wins.
// No policy is called. The stored commands are replayed as issued.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {pick,sources,previous} from './mistvale-evolution-circuit-relief-origin.mjs'
import {setup as before} from './mistvale-evolution-circuit-relief-games.mjs'
import {run} from './mistvale-evolution-circuit-relief-initiative-games.mjs'

export function details(M,job,data,offset,stop){
  const {seat,config}=job.proof.row,g=open(config)
  const seen=new Set(),remnant=new Map(),shots=[]
  try{
    for(const [n,[k,round,a]]of data.trace.entries()){
      assert.equal(g.side,k)
      assert.equal(g.s.round,round)
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(!g.s.units.some(u=>!u.side&&u.type==='leader')&&remnant.get(k)!==round){
        remnant.set(k,round);g.remnantTurns[k]++
      }
      let record
      if(k===seat&&n>=offset&&round<stop&&a.kind==='attack'){
        const actor=g.s.units.find(u=>u.id===a.id),target=g.s.units.find(u=>u.id===a.target)
        record={n,round,actor:actor.type,target:target.type,hp:target.hp,action:a}
      }
      g.act(a)
      if(record)shots.push({...record,after:g.s.units.find(u=>u.id===a.target)?.hp??0})
    }
    assert.deepEqual(g.result(),data.result)
    return {lead:data.trace.slice(offset,offset+3),shots}
  }finally{g.dispose()}
}
export async function confirm({verify=false}={}){
  const {db,all,rows}=await run({verify:true}),prior=before({locked:true})
  const M=runtime(),undo=installKnownForts(M)
  const book=sources(load(previous)),records=[]
  try{
    for(const [i,r]of rows.entries()){
      if(!r.actual.result.win)continue
      const {job,file}=all[i],target=db.targets[i]
      const old=target.opener?packed(join(prior.dir,target.opener.arm,r.id+'.json.gz')):pick(job,book)
      assert.equal(old.link,r.parent)
      const next=packed(file)
      assert.deepEqual(read(join(db.dir,'proof-'+r.arm+'-'+r.id+'.json')),{key:r.key,link:next.link})
      const at=next.data.trace.findIndex((a,n)=>n>=old.data.trace.length||digest(a)!==digest(old.data.trace[n]))
      assert.ok(at>=r.prefix.n)
      const stop=r.start+r.span
      records.push({id:r.id,link:next.link,parent:r.parent,at,stop,
        hash:digest(next.data.trace.slice(0,at)),earliest:next.data.events.find(e=>e.stage.startsWith('initiative-')),
        original:details(M,job,old.data,at,stop),trial:details(M,job,next.data,at,stop)})
    }
  }finally{undo()}
  const receipt={revision:version([import.meta.url]),source:db.key,hash:digest(records)}
  const dir=join(db.dir,'commands',digest(receipt))
  write(dir,'summary',receipt,verify)
  write(dir,'rows',records,verify)
  console.log(JSON.stringify({dir,confirmed:records.map(t=>[t.id,t.at])}))
}
if(import.meta.main)await confirm({verify:process.argv.includes('--verify')})
