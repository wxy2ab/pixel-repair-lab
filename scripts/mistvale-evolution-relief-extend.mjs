// Continuation of the original two guard cost rules for the next Shared
// batches. The source experiment was locked to 10, 11, 13, 14. Its plan and
// code stay frozen. Separate attestations cover 15 and 16. Require bit-for-
// bit equality on 14 before writing the extension in the consumer layout.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,receipt} from './mistvale-evolution-sentry-lab.mjs'
import {folder,sequence,checkpoint} from './mistvale-evolution-sentry-cycle.mjs'
import {location as cost,outcomes} from './mistvale-evolution-sentry-cost.mjs'
import {preservation} from './mistvale-evolution-sentry-strike.mjs'
import {run as responses} from './mistvale-evolution-sentry-response.mjs'
import {combine} from './mistvale-evolution-sentry-review.mjs'
import {home,block} from './mistvale-evolution-relief-match.mjs'
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',...['sentry-cost','sentry-strike','sentry-cycle',
  'sentry-review','sentry-response','relief-match'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const spec={revision,origin:digest(read(join(cost,'plan.json'))),source:checkpoint(4).key,
  check:14,apply:[15,16],rules:['joint','armed','net']}
export const dir=join(home,'extend',digest(spec))
function capture(M,db,task){
  const {value:d,hash}=receipt(db,task,'scan')
  if(!d)return {hash,price:null}
  const {proof,base}=db.load(task),g=open(proof.row.config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    let orphan=false
    for(let j=0;j<=d.offset;j++){
      const [seat,round,a]=base.trace[j]
      assert.equal(seat,g.side);assert.equal(round,g.s.round)
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader')){g.remnantTurns[seat]++;orphan=true}
      if(j===d.offset){
        assert.deepEqual([seat,round,a],[task.seat,d.round,d.pick.prior])
        const v=g.view()
        v.config.seed=0
        return {hash,price:preservation(M,v,d.pick)}
      }
      assert.ok(g.act(a))
      if(g.side!==seat||a.kind==='end')orphan=false
    }
    throw Error('Missing command')
  }finally{g.dispose()}
}
function price(n,b,verify){
  const db=setup(b.index),target=join(cost,String(b.index)),{summary:s}=checkpoint(n)
  assert.deepEqual(read(join(db.dir,'summary.json')),s.origin)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const prices=db.tasks.map(t=>capture(M,db,t))
    const summary={source:digest(s.origin),hash:digest(prices),rules:Object.fromEntries(
      spec.rules.map(k=>[k,outcomes(b.rows,prices,k)]))}
    if(n>4)write(target,'extension',{revision,spec:digest(spec),source:b.key,summary:digest(summary)},verify)
    write(target,'prices',prices,verify||n===4)
    write(target,'summary',summary,verify||n===4)
    return summary
  }finally{undo()}
}
export async function run({count=5,follow=false,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([4,5,6].includes(count)&&!(verify&&follow))
  const release=verify?()=>{}:lock(dir),history=[]
  try{
    write(dir,'plan',spec,verify)
    console.log(dir)
    for(let n=4;n<=count;n++){
      if(follow){
        const end=Date.now()+86400000
        while(!existsSync(join(folder,String(n),'seal.json'))){
          assert.ok(Date.now()<end,'Waiting for native seal')
          await delay(20000)
        }
      }
      const b=block(n),{summary:s}=checkpoint(n),output=join(dir,String(n))
      const sealed=verify||existsSync(join(output,'seal.json'))
      assert.equal(sequence[n-1],b.index)
      const p=price(n,b,sealed)
      const a=responses(b.index,sealed||n===4).summary
      assert.equal(a.source,p.source)
      history.push({index:b.index,full:s.origin.all,forward:s.selected,options:s.potential,replies:a.all,cost:p.rules})
      const report={source:b.key,price:digest(p),response:digest(a),entry:history.at(-1),running:combine(history)}
      write(output,'summary',report,sealed)
      write(output,'seal',{key:digest(report)},sealed)
      console.log(JSON.stringify(report.running))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await run({...v,count:Number(v.count??5)})
}
