// Return weights are fixed before the third map. Each return compares a
// real longer rollout with the game that stopped immediately beforehand.
// No max over suffixes, no terminal information enters the decision vector.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,statfsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root as stops,header} from './mistvale-evolution-inlet-rung-stop.mjs'
import {root as matches} from './mistvale-evolution-inlet-rung-loop.mjs'
import {get,save,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {guarded} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
import {evaluate,utility,fit,summary} from './mistvale-evolution-inlet-rung-stop-learn.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-rung-credit.mjs')].sort())
export const root=join(home,'rung-credit',revision)
export const lambda=.8
export function targets(start,changes,players,decay=lambda){
  assert.ok(decay>=0&&decay<=1&&[2,3,4].includes(players))
  const outcomes=[start.y,...changes.map(t=>t.result.y)]
  return changes.map(({level,v},i)=>{
    const b=outcomes[i]
    let target=utility(b,outcomes.at(-1))
    for(let j=outcomes.length-2;j>i;j--)target=(1-decay)*utility(b,outcomes[j])+decay*target
    return {level,v,w:3/players,target,now:utility(b,outcomes[i+1])}
  })
}
export function measured(r,stop,players){
  const {start,changes,seat,i}=r
  const {index,decisions,final}=evaluate(start,changes,stop,players)
  return {i,seat,start,changes,decisions,index,final,original:r.index,
    labels:targets(start,changes,players)}
}
function checked(rt,x,r,model,rerun){
  const {dir,origin:{m,weights},rows}=x
  const t=rows[r.seat],key=digest(x.origin)
  const last=r.changes[r.index-1]
  const arm=!last?'control':!last.level?'single':t.steps.find(s=>s.level===last.level).trials.find(q=>q.live).arm
  const item=verified(dir,key,m,last?r.seat:null,arm)
  eq([item.link,item.receipt.repairs,terminal(item.one.data,r.seat)],[r.final.link,0,r.final.y])
  if(rerun){
    const full=game(rt,m,r.seat,guarded,{...weights.model,stop:model})
    eq(digest(full),digest(item.one))
    eq(audit(rt,m,full,r.seat).repairs,0)
  }
  return digest(item.one)
}
export function spec(){
  const p=get(stops,'plan')
  eq(p,header())
  return {revision,lambda,source:digest(p),split:'search',pilot:2,limit:p.limit,
    rule:'One fixed horizon mixture. Maps 0 and 1 are retrospective. Record later SEARCH separately. No DEV input or promotion.'}
}
function add(a,b){for(const k in b)a[k]+=b[k]}
export async function run(mode,n){
  const plan=spec(),verify=mode==='verify'||mode==='replay'
  assert.ok(['run','follow','verify','replay'].includes(mode))
  assert.ok(Number.isSafeInteger(n)&&n>0&&n<=plan.limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const history=[],all=summary([]),prospective=summary([]),older=summary([])
    let prev=plan.source,chain=digest(plan)
    rt=runtime()
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(stops,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Missing confirmed prefix '+j)
        if(stop())return
        await wait(30000)
      }
      const parent=get(stops,'closed-'+j),raw=get(matches,'closed-'+j)
      const p=join(stops,'map-'+j),d=join(matches,'map-'+j),dir=join(root,'map-'+j)
      const refs=get(p,'rows'),origin=get(d,'ticket'),rawRows=get(d,'rows'),base=get(d,'model').model
      eq([parent.j,parent.chain,parent.source,parent.rows,raw.j,raw.ticket,raw.rows,raw.model],
        [j,prev,digest(raw),digest(refs),j,digest(origin),digest(rawRows),digest(get(d,'model'))])
      eq(refs.map(r=>[r.i,r.seat]),origin.m.seats.map(k=>[origin.m.i,k]))
      assert.ok(origin.m.config.seed>0&&origin.m.config.seed<0x80000000)
      const closed=existsSync(join(root,'closed-'+j+'.json')),model=fit(history)
      if(verify)assert.ok(closed)
      const ticket={j,chain,source:digest(parent),history:digest(history),stop:model}
      save(dir,'ticket',ticket,verify||closed)
      if(!closed){
        const {bsize,bavail}=statfsSync(root)
        assert.ok(bsize*bavail>=5*1024**3)
      }
      const rows=[]
      for(const ref of refs){
        if(stop())return
        const r=measured(ref,model,origin.m.players)
        const rerun=mode==='replay'||(!closed&&r.index!==ref.index)
        r.proof=checked(rt,{origin,dir:d,rows:rawRows},r,model,rerun)
        if(r.index===ref.index)eq(r.proof,ref.proof)
        rows.push(r)
      }
      save(dir,'rows',rows,closed||verify)
      const current=summary(rows)
      add(all,current)
      if(j>=plan.pilot){add(prospective,current);add(older,summary(refs))}
      history.push(...rows.flatMap(t=>t.labels))
      if(history.length>4096)history.splice(0,history.length-4096)
      const student={...base,stop:fit(history)}
      save(dir,'model',student,closed||verify)
      const seal={j,chain,source:ticket.source,ticket:digest(ticket),model:digest(student),rows:digest(rows),
        current,all,prospective,older}
      save(root,'closed-'+j,seal,verify||closed)
      chain=digest(seal);prev=ticket.source
      console.log('closed',j,JSON.stringify({current,prospective,older}))
    }
    if(n===plan.limit)save(root,'summary',{chain,all,prospective,older},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?36000:1)))
}
