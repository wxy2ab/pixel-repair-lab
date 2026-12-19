// Follow completed contact rotations without evaluating any development
// positions. The same immutable jobs can be resumed after interruption.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home as contact} from './mistvale-evolution-crossfire-source.mjs'
import {setup as late} from './mistvale-evolution-crossfire-late.mjs'
import {home,setup,run as scan} from './mistvale-evolution-sequence-source.mjs'
import {cycle} from './mistvale-evolution-sequence-cycle.mjs'
import {run as stop} from './mistvale-evolution-sequence-stop-fit.mjs'
import {run as report} from './mistvale-evolution-sequence-report.mjs'
import {run as bank} from './mistvale-evolution-sequence-bank.mjs'

async function follow(end,threads){
  assert.ok(Number.isInteger(end)&&end>=39&&end<=42)
  const release=lock(join(home,'follow'))
  try{
    for(let n=39;n<=end;n++){
      console.log('waiting for both contact arms',n)
      const folder=join(contact,'advance',String(n))
      const ready=()=>existsSync(folder)&&readdirSync(folder).some(key=>existsSync(join(folder,key,'after.json')))
      for(let i=0;!ready();i++){
        assert.ok(i<180&&existsSync(join(contact,'advance','trainer.pid')),'Resume contact rotations before continuing')
        await sleep(20000)
      }
      assert.ok(existsSync(join(late(n).dir,'summary.json')))
      if(!existsSync(join(setup(n).dir,'summary.json')))scan(n)
      stop(n-1,{next:true})
      await cycle(n,threads)
      stop(n)
      report(n)
      bank(n,n)
      bank(n,n,true)
    }
  }finally{release()}
}
if(import.meta.main)await follow(Number(process.argv[2]),Number(process.env.SEQ_WORKERS||2))
