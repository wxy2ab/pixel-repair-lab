// Commit every batch with a one-batch embargo before waiting for the
// immediately preceding labels. Restart reconstructs all gates and models.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,save,get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {inputs} from './mistvale-evolution-inlet-relay-source.mjs'
import {root as raw} from './mistvale-evolution-inlet-shoal-series.mjs'
import {controls,merge as addBoard} from './mistvale-evolution-inlet-shoal-study.mjs'
import {read as board} from './mistvale-evolution-inlet-shoal-board-stream.mjs'
import {root as field,read} from './mistvale-evolution-inlet-harbor-field.mjs'
import {locked,merge,readData,specs,has} from './mistvale-evolution-inlet-harbor-pair-study.mjs'
import {update,exercise,summary} from './mistvale-evolution-inlet-harbor-pair-loop.mjs'
const revision=version([...sources('mistvale-evolution-inlet-harbor-pair-flow.mjs')])
export const root=join(home,'harbor-pair-flow',revision)
const eq=assert.deepEqual
const block=b=>join(root,'block-'+b)
function source(b,plan){
  const seal=get(raw,'closed-'+b),t=packed(join(raw,'block-'+b,'tapes.json.gz'))
  eq([seal.b,digest(t),t.ids,t.rows.length],[b,seal.tapes,plan.queue.slice((b-1)*36,b*36),108])
  const data=merge(addBoard(t.rows,board(b)),read(b))
  return {data,inputs:digest([seal,get(field,'page-'+b)])}
}
export async function run(mode,last){
  const verify=mode==='verify',follow=mode==='follow'
  assert.ok(verify||follow||mode==='run')
  assert.ok(Number.isSafeInteger(last)&&last>=1&&last<=30)
  const unlock=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const bank=inputs(),bundle=locked(),initial=readData(184,210),control=controls()
    const p=get(raw,'plan')
    eq([p.provenance,p.split],[bank.provenance,'search'])
    const plan={revision,split:'search',queue:bank.queue.map(m=>m.i),stream:digest(p),
      seed:digest(initial),model:digest(bundle),control:digest(control),lag:2,
      protocol:'Eligibility requires a ticket sealed before the first job existed. No DEV or TEST examples.'}
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const seen=new Set(initial.map(t=>t.terrain)),closed=[],history={historical:[],forward:[]}
    let parent=digest(plan),chain=digest(plan)
    eq(seen.size,972)
    const names=specs().matrix
    async function settle(b){
      while(!has(field,'page-'+b)){
        if(stop()||mode==='run')return false
        assert.ok(!verify&&alive(field),'Resume harbor-field for page '+b)
        await sleep(15000)
      }
      const d=block(b),ticket=get(root,'ticket-'+b),state=get(d,'state'),tag=get(d,'tag')
      eq([ticket.b,ticket.model,tag.ticket],[b,digest(state),digest(ticket)])
      const {data,inputs}=source(b,plan)
      for(const [terrain,ts] of Map.groupBy(data,t=>t.terrain)){
        assert.ok(!seen.has(terrain))
        seen.add(terrain)
        eq(ts.map(t=>t.seat).sort(),Array.from({length:ts[0].c.n},(_,k)=>k))
      }
      const rows=data.map(t=>exercise(state,bundle,control,t,b)),label='closed-'+b
      const check=verify||has(root,label)
      history[tag.phase].push(...rows)
      const receipt={b,phase:tag.phase,ticket:digest(ticket),tag:digest(tag),chain,inputs,
        hash:digest(rows),now:summary(rows),all:summary(history[tag.phase])}
      save(d,'rows',rows,check)
      save(root,label,receipt,check)
      chain=digest(receipt)
      closed.push({rows,data})
      console.log('closed',b,tag.phase,receipt.now.live.auto.win,receipt.now.search.auto.hit)
      return true
    }
    for(let b=1;b<=last;b++){
      if(stop())return
      eq(closed.length,Math.max(0,b-2))
      const d=block(b),label='ticket-'+b,check=verify||has(root,label)
      const state=update(initial,closed,names)
      const ticket={b,parent,chain,model:digest(state),last:closed.length,records:state.records,
        weighted:state.weighted,gates:state.gates,extra:state.extra}
      save(d,'state',state,check)
      save(root,label,ticket,check)
      const tagged=has(d,'tag')
      const phase=tagged?get(d,'tag').phase:bank.started((b-1)*36)?'historical':'forward'
      assert.ok(['historical','forward'].includes(phase))
      save(d,'tag',{ticket:digest(ticket),phase},verify||tagged)
      parent=digest(ticket)
      console.log('locked',b,phase,ticket.records,ticket.weighted)
      if(b>1&&!await settle(b-1))return
    }
    if(!await settle(last))return
    const report={parent,chain}
    for(const [k,t] of Object.entries(history))if(t.length)report[k]=summary(t)
    save(root,'report-'+last,report,verify)
    if(last===30)save(root,'summary',report,verify)
  }finally{unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''),Number(process.argv[3]??30))
