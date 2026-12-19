// The schedule is applied to matched labels. Evaluation is by block with
// one final, predeclared SEARCH block. No DEV result is opened here.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import {home,save,get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {root as flow} from './mistvale-evolution-inlet-advance-flow.mjs'
import {block} from './mistvale-evolution-inlet-advance-revisit.mjs'
import {queue} from './mistvale-evolution-inlet-advance-bank.mjs'
import {load} from './mistvale-evolution-inlet-advance-fit.mjs'
import {arms} from './mistvale-evolution-inlet-advance-learn.mjs'
import {schedule} from './mistvale-evolution-inlet-advance-spread.mjs'
import {summary,update} from './mistvale-evolution-inlet-advance-roll.mjs'
export const root=join(home,'advance-spread')
const eq=assert.deepEqual
export function compare(rows,history,model){
  const alt=rows.map(t=>t.trigger?.kind==='wave'?{...t,picks:{...t.picks,order:schedule(model,t,history)}}:t)
  const baseline=summary(rows),spread=summary(alt)
  return {seats:rows.length,waves:baseline.waves,changed:alt.filter((t,j)=>t.picks.order[1]!==rows[j].picks.order[1]).length,
    fixed:baseline.fixed,original:baseline.hits,diverse:spread.hits,possible:spread.all,
    cost:[baseline.fixedCost,baseline.cost,spread.cost],orders:alt.map(t=>t.picks.order)}
}
function record(t,source,order){
  const m=source.scheduled.find(a=>a.i===t.i),seat=t.seat
  const base=verified(join(source.dir,String(t.i)),source.key,m,null,'base')
  const actions=[{stream:'grid',arm:'base',link:base.link,y:t.base}]
  if(t.control.arm!=='base')actions.push({stream:'outlook',...t.control})
  if(t.trigger?.kind==='wave')for(const k of arms)actions.push({stream:'advance',...t[k]})
  return {i:t.i,seat,trigger:t.trigger,picks:t.picks,order,...indexSeat(actions)}
}
export async function audit(mode){
  assert.ok(['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify',source=load(),bank=queue(),p=get(flow,'plan'),spec=get(root,'plan')
  const rule=createHash('sha256').update(readFileSync(new URL('./mistvale-evolution-inlet-advance-spread.mjs',import.meta.url))).digest('hex')
  eq(spec,{split:'search',parent:digest(p),prefix:35,afterBlock:5,rule})
  eq([p.bank,p.source,p.split],[bank.key,digest(source.result),'search'])
  const all=[],blocks=[],pages=[],reports=[]
  let chain=spec.parent
  for(let b=1;b<=6;b++){
    while(!existsSync(join(flow,'closed-'+b+'.json'))){
      if(mode!=='--follow'||!alive(flow)||existsSync(join(root,'STOP')))return
      await wait(10000)
    }
    const history=all.slice(),s=block(b,bank.duels,chain,source,all,blocks)
    const rows=all.slice(history.length),model=get(s.dir,'models').search
    const {orders,...comparison}=compare(rows,history,model)
    const records=rows.map((t,j)=>record(t,s,orders[j]))
    const distinct=records.reduce((n,t)=>n+t.traces.length,0)
    eq(distinct,blocks.at(-1).distinct)
    const next=update(source,all,blocks)
    chain=s.chain
    const page={split:'search',b,chain,key:s.key,comparison,records,next,draft:b<=spec.afterBlock}
    save(root,'block-'+b,page,verify)
    pages.push(digest(page));reports.push(comparison)
    console.log(JSON.stringify({b,distinct,comparison}))
  }
  while(!existsSync(join(flow,'summary.json'))&&mode==='--follow'&&alive(flow))await wait(500)
  const end=get(flow,'summary')
  eq(end,{plan:spec.parent,chain,blocks,totals:summary(all),next:digest(update(source,all,blocks))})
  save(root,'summary',{split:'search',source:digest(end),pages,reports,prospective:reports.at(-1),totals:end.totals},verify)
}
if(import.meta.main)await audit(process.argv[2])
