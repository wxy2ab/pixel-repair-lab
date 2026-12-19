// Pair a frozen Duet checkpoint with the most recent earlier stopping
// weights, on exactly the cases chosen by its unmodified recall job.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version,compress} from './mistvale-evolution-jobs.mjs'
import {path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as baseline,report} from './mistvale-evolution-inlet-duet-recall.mjs'
import {root as input,extract} from './mistvale-evolution-inlet-duet-second-loop.mjs'
import {root as retained} from './mistvale-evolution-inlet-rung-retain.mjs'
import {player} from './mistvale-evolution-inlet-duet-guard-policy.mjs'
import {size} from './mistvale-evolution-inlet-rung-stop-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-duet-guard.mjs')].sort())
export const root=join(home,'duet-guard',revision)
const eq=assert.deepEqual
export function pair(weights,stop){
  eq(Object.keys(stop).sort(),['threshold','weights'])
  assert.ok(Number.isFinite(stop.threshold)&&Array.isArray(stop.weights)&&stop.weights.length===size&&
    [...stop.weights].every(Number.isFinite))
  return {...weights,stop:{threshold:stop.threshold,weights:stop.weights.slice()}}
}
export function checkpoint(j,check=true){
  const t=get(join(input,'map-'+j),'ticket'),s=get(retained,'closed-'+(j-1))
  const prev=get(join(retained,'map-'+(j-1)),'model')
  const prior=get(baseline,'checked-'+j),spec=get(join(baseline,'before-'+j),'ticket')
  eq([s.j,s.model,t.j,digest(t),digest(t.weights),prior.key],[j-1,digest(prev),j,spec.ticket,spec.student,digest(spec)])
  eq(get(input,'closed-'+j).ticket,spec.ticket)
  eq(prior.rows.map(r=>[r.i,r.seat,r.source,r.old]),spec.cases.map(c=>[c.m.i,c.seat,c.link,c.y]))
  if(check)eq(extract(j),t.weights)
  return {weights:pair(t.weights,prev.stop),before:digest(prior),source:digest(s),prior,spec}
}
export async function run(mode,n){
  const p=get(baseline,'plan'),q=get(retained,'plan'),verify=mode==='verify'
  eq([p.split,q.split,p.interval,p.source],['search','search',10,digest(get(input,'plan'))])
  assert.ok(['follow','verify','run'].includes(mode)&&Number.isInteger(n)&&n>=10&&n<=q.limit&&n%10===0)
  const unlock=verify?()=>{}:lock(root),plan={revision,baseline:digest(p),retained:digest(q),split:'search',
    interval:p.interval,rule:'Only change the stopping controller. Pair all cases including failures.'}
  let rt
  try{
    save(root,'plan',plan,verify)
    console.log(root)
    let receipt=digest(plan)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=p.interval-1;j<n;j+=p.interval){
      if(stop())return
      while(!existsSync(join(baseline,'checked-'+j+'.json'))||!existsSync(join(retained,'closed-'+(j-1)+'.json'))){
        if(mode!=='follow')throw Error('Incomplete pair '+j)
        if(stop())return
        await wait(30000)
      }
      const archived=existsSync(join(root,'checked-'+j+'.json'))
      const {weights,before,source,prior,spec}=checkpoint(j,verify||!archived)
      const dir=join(root,'before-'+j),ticket={j,receipt,source,before,student:digest(weights)},key=digest(ticket)
      save(dir,'ticket',ticket,verify||archived)
      const rows=[]
      for(const [index,{m,seat,y,link}] of spec.cases.entries()){
        if(stop())return
        const arm='guard',file=path(dir,m,seat,arm),fresh=!existsSync(file)
        if(fresh){
          assert.ok(!archived&&!verify)
          rt??=runtime()
          const one=game(rt,m,seat,player,weights),receipt=audit(rt,m,one,seat)
          eq(receipt.repairs,0)
          const request=digest([key,m.i,m.terrain,seat,arm])
          compress(file,{request,one,receipt,link:digest([request,one,receipt])})
        }
        const item=verified(dir,key,m,seat,arm)
        eq(item.receipt.repairs,0)
        if(!fresh&&(verify||!archived)){
          rt??=runtime()
          eq(audit(rt,m,item.one,seat),item.receipt)
        }
        const now=terminal(item.one.data,seat),fixed=prior.rows[index].now
        const row={i:m.i,seat,source:link,link:item.link,old:y,fixed,now}
        save(dir,'seat-'+m.i+'-'+seat,row,verify||archived)
        rows.push(row)
        console.log(j,m.i,seat,fixed.win,now.win,now.rounds,now.losses)
      }
      const data={j,receipt,key,rows,stats:report(rows),paired:report(rows.map(r=>({...r,old:r.fixed}))),
        rescued:rows.filter(r=>!r.fixed.win&&r.now.win).length,dropped:rows.filter(r=>r.fixed.win&&!r.now.win).length}
      save(root,'checked-'+j,data,verify||archived)
      receipt=digest(data)
      console.log('checked',j,JSON.stringify(data.stats))
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?get(retained,'plan').limit:10)))
}
