// Retrospective only. Validate the recorded native traces, do not start any games.
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
const dir=join(root,'training/mistvale/evolution')
const source='inlet/problems/cb2919996b2e028e68bcb8dff3ad442c2f1eab1d67f56cb0ac297f91c38e4631'
const inputs=['inlet-bridge-run/8f2cd68de7104d14b4ec9db19b8eb92e03809db79580c63aa05407a3dfa1e8d5',
  'inlet-bridge-fort/b40ddd3c5c684f26acd1435d72f78817a4f82da744d27dbed5dd75e48cc3ac81']
const get=(name,file)=>JSON.parse(readFileSync(join(dir,name,file+'.json'),'utf8'))
function sealed(folder,hash=get(folder,'summary').hash){
  const plan=get(folder,'plan'),rows=get(folder,'rows')
  assert.equal(digest(plan),folder.split('/').at(-1))
  assert.equal(digest(rows),hash)
  return {plan,rows}
}
const count=(arr,f)=>arr.filter(f).length
function eventLog(a,file){
  const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(join(dir,file))))
  const d=one.data,r=a.report,second=r.own.filter(t=>t.removed)[1],first=r.incoming[0],last=r.incoming.at(-1)
  assert.deepEqual([digest([request,one,receipt]),link,d.hash,d.repairs,receipt.n],[link,a.link,r.hash,[],d.trace.length])
  const cut=second.offset+1
  for(const x of [...r.own,...r.incoming]){
    const [k,round,action]=d.trace[x.offset]
    assert.deepEqual([k,round,action.id,action.target,action.kind],[x.actor,x.round,x.attacker,x.target,'attack'])
  }
  assert.ok(last.removed&&second.round===8)
  return {arm:a.arm,won:r.won,file,link,trace:d.hash,cut,common:a.common??null,second,first,last,
    nextShots:r.own.filter(x=>x.offset>=cut),prefix:digest(d.trace.slice(0,cut)),commands:d.trace.length}
}
function distinct(arr){return [...new Map(arr.map(t=>[t.trace,t])).values()]}
export function audit(verify=false){
  const {plan:ref,rows:pending}=sealed(source)
  const original=pending.find(t=>t.map===3680&&t.seat===3)
  const all=ref.sources.filter(t=>!t.folder.startsWith('inlet/book')).flatMap(({folder,hash})=>
    sealed(folder,hash).rows.find(t=>t.i===3680&&t.seat===3).paid.map(a=>({...a,folder})))
  const historical=distinct(all.filter(t=>t.report.kills===2).map(a=>eventLog(a,a.folder.split('/')[0]+'/'+a.file)))
  assert.deepEqual([all.length,historical.length],[original.attempts,original.allButOne])
  assert.ok(historical.every(t=>t.last.round===9&&!t.nextShots.length))
  const cases=inputs.flatMap(folder=>{
    const {plan,rows}=sealed(folder)
    return rows.map(a=>{
      const t=eventLog(a,folder+'/games/3680-3-'+a.arm+'.json.gz')
      assert.ok(a.matched&&a.common>=t.cut&&t.prefix===plan.entries[a.q.path].prefix)
      return {...t,opening:a.q.path,firstTurn:a.changes.filter(e=>e.round===8).map(t=>t.action)}
    })
  })
  const seen=distinct(cases),advanced=seen.filter(a=>a.nextShots.length)
  assert.deepEqual([seen.length,advanced.map(a=>a.arm)],[13,['fort-5']])
  const manifest={revision:version([import.meta.url]),source,inputs,i:3680,seat:3,split:'search'}
  const key=digest(manifest),out=join(dir,'inlet-bridge-audit',key)
  const report={key,original,historical,firstAttacker18:count(historical,t=>t.first.attacker===18),
    firstAttacker10:count(historical,t=>t.first.attacker===10),lastAttacker15:count(historical,t=>t.last.attacker===15),
    trials:cases.length,unique:seen.length,wins:count(cases,t=>t.won),advanced:advanced.map(t=>t.arm),cases,
    caveat:'The second group retained the original parameters. It used the cloak default and evasion ordering. No stacked ward/mist test was performed. No win required legacy verification.'}
  write(out,'plan',manifest,verify);write(out,'summary',report,verify)
  console.log(key,report.trials,report.unique,report.advanced,report.firstAttacker18,report.firstAttacker10,report.lastAttacker15)
}
if(import.meta.main)audit(process.argv.includes('--verify'))
