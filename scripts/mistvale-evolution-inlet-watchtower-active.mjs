// The engine switches to remnant() immediately after leader death.
// Reconstruct control at the precise observation, before any decisions.
// Raw eligible pair receipts retain their original hash. Non-controller
// turns enter the denominator as unchanged and never create labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {root as raw,setup,trial,summary} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {root as input,reference} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {samples,fit,decisions,report} from './mistvale-evolution-inlet-watchtower-fit.mjs'
import {inspect} from './mistvale-evolution-inlet-watchtower-flow.mjs'
const revision=version([...sources('mistvale-evolution-inlet-watchtower-active.mjs')])
export const root=join(home,'watchtower-active',revision)
const eq=assert.deepEqual
export function available(g,data,t){
  const {seat,first}=t
  for(let j=0;j<first.offset;j++){
    const [k,r,a]=data.trace[j]
    eq([g.side,g.s.round],[k,r])
    assert.ok(g.act(a))
  }
  eq([g.side,g.s.round,data.trace[first.offset]],[seat,first.round,[seat,first.round,first.prior]])
  return g.s.units.some(u=>!u.side&&u.type==='leader')
}
function controlled(M,p,m,t){
  if(!t.first)return t
  const r=p.plan.rows.find(r=>r.i===t.i&&r.seat===t.seat)
  const {data}=reference(p,m,r),g=open(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[data.combat,m.terrain])
    return available(g,data,t)?t:{...t,first:null}
  }finally{g.dispose()}
}
export async function run(mode,n=36){
  assert.ok(['run','verify','replay'].includes(mode)&&Number.isInteger(n)&&n>=1&&n<=36)
  const verify=mode!=='run',unlock=verify?()=>{}:lock(raw)
  let undo,mask
  try{
    const spec=setup(),{key,p}=spec,plan={revision,source:key,split:'search',pages:36,
      protocol:'Single intervention. Exclude engine-controlled remnant actions. Prequential per six whole maps. Full challengers, no equal command cap.'}
    eq(get(raw,'plan'),spec.plan)
    save(root,'plan',plan,verify)
    const M=native(),history=[],rows=[],stop=()=>!verify&&existsSync(join(root,'STOP'))
    undo=installKnownForts(M);mask=protectedView(M)
    console.log(root)
    let chain=digest(plan)
    for(let b=0;b<n;b++){
      if(stop())return
      const model=fit(history),ticket={b,chain,model,past:digest(history)}
      save(root,'ticket-'+b,ticket,verify)
      const tasks=[],batch=[],labels=[]
      for(let j=b*6;j<b*6+6;j++){
        const file='map-'+j
        while(!verify&&!existsSync(join(input,file+'.json'))){
          if(stop())return
          await wait(8000)
        }
        const q=get(input,file),m=spec.plan.maps[j]
        eq([q.key,q.batch.map(t=>[t.i,t.seat])],[spec.plan.source,m.seats.map(k=>[m.i,k])])
        for(const t of q.batch)tasks.push({t,m})
      }
      for(const {t,m} of tasks.sort((a,b)=>a.t.y.actions-b.t.y.actions)){
        if(stop())return
        const s=controlled(M,p,m,t),remnant=s!==t
        const routes={shoal:'shoal',trade:'trade',protect:'protect',...decisions(model,m.config,s.first,s.y.win)}
        const result=trial(M,mask,spec,m,s,verify,mode==='replay')
        inspect(m,result,key,s)
        const name='seat-'+t.i+'-'+t.seat
        if(!remnant)save(raw,name,result,verify)
        const row={...result,routes,remnant}
        save(root,name,row,verify)
        labels.push(...samples(m.config,row))
        batch.push(row)
        console.log(b,batch.length,t.i,t.seat,remnant?'remnant':JSON.stringify(summary([row])))
      }
      eq(batch.length,18)
      rows.push(...batch);history.push(...labels)
      const receipt={chain,ticket:digest(ticket),rows:digest(batch),labels:digest(labels),
        remnant:rows.filter(t=>t.remnant).length,all:report(rows)}
      save(root,'rows-'+b,batch,verify)
      save(root,'closed-'+b,receipt,verify)
      chain=digest(receipt)
      console.log('closed',b,JSON.stringify(receipt.all))
    }
    if(n===36)save(root,'summary',{chain,model:fit(history),all:report(rows)},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),process.argv[3]===undefined?36:Number(process.argv[3]))
