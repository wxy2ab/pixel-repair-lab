// Compare cast timings on exactly the same diagnostic maps. These maps
// are outside both training and the two independent win-rate panels.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {samples,simulate,report} from './diagnose-mistvale-v139.mjs'
import {batch,sha} from './mistvale-parallel.mjs'
import {save,read,json,hash,write} from './mistvale-v139-data.mjs'
import './mistvale-v139-runtime.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('inspect139/')
if(worker||import.meta.main){
  const key='control/skills',actor=hash('skills','plans','policy','weights')
  const data=process.argv.includes('--summary')?read(key):
    await batch(file,'inspect139/'+actor,samples(),job=>simulate(job,true),process.argv[2])
  if(data){
    const ref=json('diagnosis')
    assert.equal(ref.sha,sha(JSON.stringify(ref.raw)))
    assert.deepEqual(report(ref.raw).controlled,ref.controlled)
    assert.equal(data.length,ref.raw.length)
    for(const [i,t] of data.entries()){
      for(const k of ['i','seat','config','openingHash','terrainHash'])assert.deepEqual(t[k],ref.raw[i][k])
      assert.equal(t.stats.skills,t.rounds.reduce((n,g)=>n+g.casts.length,0))
    }
    const info=report(data)
    save(key,data,{actor,reference:ref.sha,...info})
    const compact=r=>({games:r.games,turns:r.turns,casts:r.casts,before:r.beforeLastAttack,
      debuffs:r.skillKinds.debuff?.casts??0,buffs:r.skillKinds.buff?.casts??0,
      healing:r.heal.hp,active:r.idsUsed,opportunities:r.alternative.distinct})
    const summary={v138:compact(ref.controlled),v139:compact(info.controlled)}
    write('control/timing',summary)
    console.table(summary)
  }
}
