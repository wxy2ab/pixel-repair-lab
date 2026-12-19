// In FFA, the match can time out even though the candidate has already
// been eliminated. Recover the eliminated side's death from its orders too.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup} from './mistvale-evolution-sanctuary-games.mjs'
import {compare} from './mistvale-evolution-sanctuary-audit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {replay} from './mistvale-evolution-bastion-autopsy.mjs'
const revision=version([import.meta.url,'mistvale-evolution-sanctuary-audit.mjs'])
export function report(verify=false){
  const M=runtime(),db=setup(M),restore=installKnownForts(M)
  try{
    const {hash,...audit}=read(join(db.dir,'audit-all.json'))
    assert.equal(hash,digest(audit))
    assert.equal(audit.key,db.key)
    const rows=read(join(db.dir,'rows.json'))
    assert.equal(digest(rows),read(join(db.dir,'summary.json')).hash)
    assert.deepEqual(audit.data.flatMap(t=>t.rows.map(r=>r.link)),rows.map(r=>r.link))
    const extras=[]
    const data=audit.data.map(t=>{
      const records=t.rows.map(r=>{
        const job=db.jobs.get(r.id),{seat}=job.proof.row
        const {data,log,link}=packed(join(db.dir,t.arm,r.id+'.json.gz'))
        assert.equal(digest([r.key,data,log]),r.link)
        assert.equal(link,r.link)
        if(r.death!==null||data.result.outAt[seat]===null)return r
        assert.equal(data.result.reason,'timeout')
        const recap=replay(M,{...job,base:data})
        extras.push({arm:t.arm,id:r.id,rounds:recap.rounds,death:recap.death.round,outAt:recap.outAt})
        return {...r,death:recap.death.round,deathDelta:recap.death.round-r.originalDeath,
          firstTarget:recap.strikes[0]?.round??null,remaining:recap.death.remaining}
      })
      const summary=compare(records)
      return {arm:t.arm,summary,records}
    })
    const body={revision,key:db.key,audit:hash,extras,data,all:compare(data.flatMap(t=>t.records)),
      unique:new Set(rows.map(t=>t.actual.result.hash)).size}
    write(db.dir,'report',{...body,hash:digest(body)},verify)
    console.log(JSON.stringify({extras,unique:body.unique,all:body.all,arms:data.map(t=>[t.arm,t.summary.lord])}))
    return body
  }finally{restore()}
}
if(import.meta.main)report(process.argv.includes('--verify'))
