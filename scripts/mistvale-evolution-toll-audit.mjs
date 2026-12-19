// Attribution on archived controls. A last danger window is chosen only
// retrospectively. It is never an input to the live policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {baseline} from './mistvale-evolution-pivot-source.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {alert,risk,situation,response} from './mistvale-evolution-toll-position.mjs'
import {home,book,prior,id} from './mistvale-evolution-toll-games.mjs'
const revision=version([import.meta.url,...['toll-games','toll-position','truce-frames','fork-source',
  'pivot-source','council-games','relief-mask'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function run(verify=false){
  const old=prior(),core=book('core'),f=frames(),fetch=input(),P=masked(runtime())
  const map=new Map(f.rows.map(t=>[id(t),t.frames]))
  const tasks=new Map(core.jobs.map(t=>[id(t.t),t]))
  const plan={revision,base:old.key,core:core.key,frames:f.key,
    selected:'68 seats with no prior winning line, retrospective last voluntary end'}
  const key=digest(plan),dir=join(home,'audit',key)
  write(dir,'plan',plan,verify)
  const rows=old.rows.filter(t=>!t.wins.length).map(row=>{
    const k=id(row),{t,model}=tasks.get(k),src=fetch(t),data=baseline(t,src).data
    const positions=map.get(k),last=positions.findLast(t=>t.target)
    const forecast=risk(model,last.p),entry=core.rows.find(t=>id(t)===k),acted=entry.trials.toll.first
    const selected=acted&&acted.round<last.p.round
    let observation
    scan({proof:src.proof,base:{...data,win:false}},({round,view:v})=>{
      if(round!==last.p.round)return
      const b=situation(P,v)
      assert.ok(b)
      const {lord,direct,open,s}=b
      const alarm=alert(forecast,open,direct)
      const canMove=!lord.acted&&!!lord.mp&&P.moves(v,lord.id,false).length>0
      const order=s.commands?.[0]
      const ward=!!order&&!order.used&&order.points>=P.commandTypes.ward.cost
      const q=response(P,v,forecast,new Set())
      if(!selected)assert.equal(q?.reason,acted?.step.reason)
      const cause=selected?'earlier':q?'now':!alarm?'alarm':!canMove?'spent':'declined'
      observation={id:k,players:t.players,round,open,direct,canMove,ward,alarm,forecast,cause,
        startDirect:last.p.direct>0,attack:last.target.targeted,burst:last.target.burst,
        first:acted?.round??null,decision:q?.reason??null}
    },['end'])
    assert.ok(observation)
    return observation
  })
  const counts=ts=>Object.fromEntries(Object.entries(Object.groupBy(ts,t=>t.cause)).map(([k,v])=>[k,v.length]))
  const summary={key,hash:digest(rows),conditions:[true,false].map(open=>{
    const group=rows.filter(t=>t.open===open)
    return {open,n:group.length,causes:counts(group),
      counts:Object.fromEntries(['direct','startDirect','canMove','ward','attack','alarm','burst'].map(k=>[k,group.filter(t=>t[k]).length]))}
  })}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)run(process.argv.includes('--verify'))
