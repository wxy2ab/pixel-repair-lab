// Mixed opponents never supply a score here. Play every seat against
// independent, identically frozen Shoal controllers on SEARCH maps.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,save,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as ladder} from './mistvale-evolution-inlet-ladder-loop.mjs'
import {runMap} from './mistvale-evolution-inlet-rung-play.mjs'
import {fit,advance} from './mistvale-evolution-inlet-rung-learn.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-rung-loop.mjs')].sort())
export const root=join(home,'rung-loop',revision)
export function setup(){
  const p=get(ladder,'plan')
  eq(p.split,'search')
  return {revision,engine:environment(),release,source:digest(p),split:'search',limit:p.limit,
    protocol:'All-Shoal control. Rotate each seat. Only pre-map first-action weights from Ladder. Compare up to two subsequent edits, no default promotion.'}
}
export function input(j,prev){
  const d=join(ladder,'map-'+j),s=get(ladder,'closed-'+j),t=get(d,'ticket')
  eq([t.j,t.chain,s.j,s.chain,s.ticket],[j,prev,j,prev,digest(t)])
  const {m,model:{live,margin}}=t
  assert.ok(m.config.seed>0&&m.config.seed<0x80000000&&Number.isFinite(margin))
  assert.ok(live===null||live.length===33&&live.every(Number.isFinite))
  eq(m.seats,m.config.races.map((r,k)=>k))
  return {m,first:{live,margin},source:digest(s)}
}
export function close(dir,j,ticket,data,history,diag,verify){
  const {rows,labels,baseline}=data,{m,chain,source}=ticket,key=digest(ticket)
  eq(rows.map(r=>[r.i,r.seat]),m.seats.map(seat=>[m.i,seat]))
  eq(labels.length,rows.reduce((n,r)=>n+r.steps.reduce((s,t)=>s+t.trials.length,0),0))
  save(dir,'rows',rows,verify);save(dir,'labels',labels,verify)
  const next=advance(diag,rows)
  history.push(...labels)
  if(history.length>4096)history.splice(0,history.length-4096)
  const weights=fit(ticket.weights.model,history,next)
  save(dir,'model',weights,verify)
  const receipt={j,chain,source,ticket:key,rows:digest(rows),labels:digest(labels),
    model:digest(weights),baseline,diag:next}
  save(root,'closed-'+j,receipt,verify)
  return {diag:next,chain:digest(receipt),prev:source}
}
export async function run(mode,n){
  const plan=setup()
  assert.ok(['follow','run','verify','replay'].includes(mode))
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=plan.limit)
  const verify=mode==='verify'||mode==='replay'
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const history=[],seen=new Set()
    let state={prev:plan.source,chain:digest(plan),diag:{bad:0,dry:0}}
    rt=runtime()
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(ladder,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Waiting for SEARCH '+j)
        if(stop())return
        await wait(30000)
      }
      const {prev,chain,diag}=state
      const {m,first,source}=input(j,prev)
      assert.ok(!seen.has(m.terrain)&&!seen.has(m.config.seed))
      seen.add(m.terrain);seen.add(m.config.seed)
      const weights=fit(first,history,diag),ticket={j,chain,m,source,weights,history:digest(history)}
      const dir=join(root,'map-'+j),closed=existsSync(join(root,'closed-'+j+'.json'))
      if(verify)assert.ok(closed)
      save(dir,'ticket',ticket,verify||closed)
      let data
      if(!verify&&closed){
        const {baseline}=get(root,'closed-'+j)
        data={rows:get(dir,'rows'),labels:get(dir,'labels'),baseline}
      }else{
        const disk=statfsSync(root)
        if(!verify)assert.ok(disk.bavail*disk.bsize>=5*1024**3,'Insufficient storage')
        data=runMap(rt,dir,ticket,mode,stop)
        if(!data)return
      }
      state=close(dir,j,ticket,data,history,diag,verify||closed)
      console.log('closed',j,JSON.stringify(state.diag.total))
    }
    if(n===plan.limit)save(root,'summary',state,verify)
    return state
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}
