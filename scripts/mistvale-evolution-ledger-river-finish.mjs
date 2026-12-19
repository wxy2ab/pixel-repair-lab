// Read a bounded follow log. No matches, training or imports of the engine
// while the two workers run. Only after their verified exit, project aliases
// on the separately sealed next panel and validate the decision receipt.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync,unlinkSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
const home=fileURLToPath(new URL('../training/mistvale/evolution/ledger-river/',import.meta.url))
const expected='59c4ac68871879fdbe3966ed652516b0d19c5bf12fad18fed141e383889b5a58'
const log=data=>console.log(JSON.stringify({time:new Date().toISOString(),pid:process.pid,...data}))
export function receipt(lines,pid,n,live,locked,now=Date.now()){
  const first=lines[0],last=lines.at(-1)
  if(!first||first.key!==expected||first.through!==n||!lines.every(t=>t.pid===pid)||
    !Number.isSafeInteger(first.deadline))return 'invalid'
  if(now>first.deadline+2*3600000)return 'expired'
  if(last.action==='stop')return 'stopped'
  if(live||locked)return 'wait'
  if(last.action!=='complete'||last.through!==n)return 'incomplete'
  const checked=lines.find(t=>t.action==='verified'&&t.n===n)
  if(checked?.summary?.stage!==n||checked.summary.trainingOnly!==true||
    checked.summary.promotion!==false)return 'unconfirmed'
  return 'ready'
}
function running(pid){
  try{process.kill(pid,0);return true}catch(e){if(e.code==='ESRCH')return false;throw e}
}
export async function finish({pid,n,name}){
  assert.ok(Number.isSafeInteger(pid)&&pid>1&&Number.isSafeInteger(n)&&n>=38&&n<5000)
  assert.ok(/^follow[0-9]+-[0-9]{8}-[0-9]{6}\.out\.log$/.test(name))
  const file=join(home,'runs',name),lock=join(home,'runs','finish-'+n+'.pid')
  writeFileSync(lock,String(process.pid),{flag:'wx'})
  try{
    for(;;){
      const lines=readFileSync(file,'utf8').trim().split(/\r?\n/).map(t=>JSON.parse(t))
      const phase=receipt(lines,pid,n,running(pid),existsSync(join(home,'follow','trainer.pid')))
      log({phase,n,watching:pid,tail:lines.at(-1).time})
      if(phase==='ready')break
      if(phase!=='wait')return
      await delay(180000)
    }
    if(existsSync(join(home,'pause'))||existsSync(join(home,'cycles',expected,'trainer.pid')))
      return log({phase:'stopped'})
    const {rebuild}=await import('./mistvale-evolution-ledger-river-views.mjs')
    const {transfer}=await import('./mistvale-evolution-ledger-river-transfer.mjs')
    log({phase:'projected',result:await rebuild(n)})
    const outcome=await transfer(n)
    log({phase:'scored',outcome})
    assert.deepEqual(await transfer(n,true),outcome)
    log({phase:'verified',outcome})
  }finally{
    if(readFileSync(lock,'utf8')===String(process.pid))unlinkSync(lock)
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{pid:{type:'string'},through:{type:'string'},log:{type:'string'}}})
  await finish({pid:Number(v.pid),n:Number(v.through),name:v.log})
}
