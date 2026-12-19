// Replay the second-cell choice only when it was also the independently
// scheduled live Stance order. No unplayed alternatives receive a label.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {runtime,game,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {root as duet} from './mistvale-evolution-inlet-duet-loop.mjs'
import {root as stance} from './mistvale-evolution-inlet-stance-loop.mjs'
import {store} from './mistvale-evolution-inlet-stance-play.mjs'
import {alternative,player} from './mistvale-evolution-inlet-duet-second.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-duet-second-loop.mjs')].sort())
export const root=join(home,'duet-second-loop',revision)
const map=(d,j)=>join(d,'map-'+j)
function setup(){
  const a=get(duet,'plan'),b=get(stance,'plan')
  eq([a.split,b.split],['search','search'])
  return {revision,split:a.split,duet:digest(a),stance:digest(b),limit:b.limit,screened:6,
    protocol:'Earlier retarget has priority. Second formation cell only on the first chronological proposal if selected by pre-map Stance. No map-specific exceptions.'}
}
const initial=p=>({chain:digest(p),duet:p.duet,stance:p.stance,history:[]})
export function enabled(history){
  return history.reduce((n,t)=>n+t,0)>=0
}
function ticket(j,state,check){
  const a=get(duet,'closed-'+j),b=get(stance,'closed-'+j)
  const q=get(map(duet,j),'ticket'),r=get(map(stance,j),'ticket')
  eq([a.chain,b.chain,a.ticket,b.ticket,q.m,a.j,b.j],[state.duet,state.stance,digest(q),digest(r),r.m,j,j])
  const weights={duet:q.weights,stance:r.weights.model,enabled:enabled(state.history)}
  const t={j,chain:state.chain,duet:digest(a),stance:digest(b),m:q.m,weights}
  save(map(root,j),'ticket',t,check)
  return {t,a,b}
}
function stats(rows,old={}){
  const total={seats:rows.length,base:0,first:0,live:0,gain:0,loss:0,eligible:0,changed:0,saved:0,dropped:0}
  for(const {b,prior,y,eligible,use} of rows){
    total.base+=+b.win;total.first+=+prior.win;total.live+=+y.win
    total.gain+=+(!b.win&&y.win);total.loss+=+(b.win&&!y.win)
    total.eligible+=+eligible;total.changed+=+use
    total.saved+=+(!prior.win&&y.win);total.dropped+=+(prior.win&&!y.win)
  }
  for(const k in total)total[k]+=old[k]??0
  return total
}
function step(j,p,state,check,rt){
  const {t,a,b}=ticket(j,state,check),{m,weights}=t
  const original=get(map(duet,j),'rows'),standing=get(map(stance,j),'rows')
  const dir=map(store,j),events=get(dir,'events'),key=digest(get(dir,'ticket'))
  eq([digest(original),digest(standing),digest(events)],[a.rows,b.rows,b.events])
  const rows=[],labels=[]
  for(const seat of m.seats){
    const r=original[seat],q=standing[seat],e=events[seat][0]
    eq([r.seat,q.seat,r.b,r.position],[seat,seat,q.b,e?.offset??null])
    const pick=e&&(r.first===null||e.offset<r.first)&&alternative({...weights,enabled:true},e)
    const eligible=!!pick,use=eligible&&weights.enabled
    let link=r.link,y=r.y
    if(eligible){
      const u=q.trials.find(x=>x.arm===q.live)
      eq([u.position,u.index,u.limit,u.kind],[0,pick.index,pick.limit,'live'])
      const item=verified(dir,key,m,seat,q.live)
      eq([item.link,terminal(item.one.data,seat)],[u.link,q.y])
      labels.push(+q.y.win-(+r.y.win))
      if(use){link=u.link;y=q.y}
      if(rt){
        const one=game(rt,m,seat,player,weights)
        eq(audit(rt,m,one,seat).repairs,0)
        eq(terminal(one.data,seat),y)
        if(use)eq(digest(one),digest(item.one))
      }
    }
    rows.push({seat,b:r.b,prior:r.y,eligible,use,link,y})
  }
  save(map(root,j),'rows',rows,check)
  state.history.push(...labels)
  state.history=state.history.slice(-128)
  state.total=stats(rows,state.total)
  if(j>=p.screened)state.later=stats(rows,state.later)
  const s={j,chain:state.chain,ticket:digest(t),rows:digest(rows),labels,total:state.total,
    later:state.later??null}
  save(root,'closed-'+j,s,check)
  state.chain=digest(s);state.duet=t.duet;state.stance=t.stance
}
export function extract(n){
  const p=setup(),s=initial(p)
  save(root,'plan',p,true)
  assert.ok(Number.isInteger(n)&&n>=0&&n<p.limit)
  for(let j=0;j<n;j++)step(j,p,s,true)
  return ticket(n,s,true).t.weights
}
export async function run(mode,n){
  const p=setup(),s=initial(p)
  assert.ok(['run','verify','replay','follow'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=p.limit)
  const verify=['verify','replay'].includes(mode),release=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',p,verify)
    console.log(root)
    if(mode==='replay')rt=runtime()
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    for(let j=0;j<n;j++){
      if(stop())return
      while(!existsSync(join(duet,'closed-'+j+'.json'))){
        if(mode!=='follow')throw Error('Waiting for SEARCH '+j)
        if(stop())return
        await wait(30000)
      }
      step(j,p,s,verify||existsSync(join(root,'closed-'+j+'.json')),rt)
      console.log('closed',j,JSON.stringify(s.total))
    }
    if(n===p.limit)save(root,'summary',{chain:s.chain,total:s.total,later:s.later},verify)
  }finally{rt?.close();release()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const mode=process.argv[2]?.slice(2)
  await run(mode,Number(process.argv[3]??(mode==='follow'?setup().limit:1)))
}
