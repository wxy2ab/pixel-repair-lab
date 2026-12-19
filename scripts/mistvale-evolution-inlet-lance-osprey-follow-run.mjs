import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import * as direct from './mistvale-evolution-inlet-lance-osprey-trial.mjs'
import * as medicine from './mistvale-evolution-inlet-lance-osprey-burst-trial.mjs'
import * as school from './mistvale-evolution-inlet-lance-osprey-school.mjs'
import {root as hazard} from './mistvale-evolution-inlet-lance-osprey-burst-school.mjs'
import {offer} from './mistvale-evolution-inlet-lance-osprey-burst-live.mjs'
import {driver} from './mistvale-evolution-inlet-lance-osprey-follow.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-follow-run.mjs')].sort())
export const root=join(home,'lance-osprey-follow',revision)
export const plan={revision,split:'search',from:48,limit:120,
  rule:'Every first tactical change, regardless of outcome. Re-evaluate mist after the real change. A second purchase is permitted only on a live warning.'}
export function inspect({M,mask},m,one,seat,off,net){
  return replay(M,mask,m,one.data,(k,r,a)=>k===seat&&a.kind==='end',(v,a,i,k,r)=>{
    if(i<=off)return
    const p=offer(M,v,net,'mist')
    if(p)return {...p,i,r}
  })
}
// A first end move can use a shared cached evade/escort receipt. Check
// that alias explicitly. The live driver always labels its action "once".
export function firstEvents(events,name){
  assert.ok(['once','evade','escort'].includes(name))
  eq(events.length,1)
  eq(events[0].arm,name)
  if(name!=='once')eq(events[0].kind,name)
  return [{...events[0],arm:'once'}]
}
export function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  assert.ok((verify||mode==='run')&&Number.isInteger(n)&&n>plan.from&&n<=plan.limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    save(root,'plan',plan,verify);console.log(root)
    const burst=get(hazard,'model').net,total={seats:0,first:0,second:0,better:0,gain:0,lost:0,novel:0}
    let chain=digest(plan),a=digest(get(direct.root,'plan')),b=digest(get(medicine.root,'plan'))
    for(let j=plan.from;j<n;j++){
      if(!verify&&existsSync(join(root,'STOP')))return
      const tag='closed-'+j,d=join(root,'map-'+j),done=existsSync(join(root,tag+'.json'))
      const x=get(direct.root,tag),z=get(medicine.root,tag),{m,stamp}=source(j)
      eq([x.chain,z.chain,x.j,z.j],[a,b,j,j])
      a=digest(x);b=digest(z)
      const net=school.read(school.checkpoint(j)).full
      const ticket={chain,j,a,b,stamp,net:digest(net),burst:digest(burst)},key=digest(ticket)
      save(d,'ticket',ticket,verify||done)
      const rows=[]
      for(const r of x.records){
        const {seat,offers}=r,first=offers.initiative
        eq(z.rows[seat].b,r.b)
        total.seats++
        if(!first)continue
        total.first++
        const name=r.p.map.once,base=r.ys[name]
        const ref=verified(join(direct.root,'map-'+j),x.key,m,seat,name)
        eq([ref.link,ref.one.data.hash],[r.trials[name].link,base.hash])
        rt??=runtime()
        const q=inspect(rt,m,ref.one,seat,first.offset,burst)
        const row={seat,first:first.offset,ref:ref.link,q,base}
        if(q){
          const t=trial(rt,d,key,m,ref.one,seat,'follow',driver,{net,burst},done&&!verify?'verify':mode)
          const {one}=verified(d,key,m,seat,'follow')
          eq(t.b,base)
          medicine.check(one,ref.one,seat,'mist',t,q)
          eq(one.orders[seat].filter(e=>e.stage==='command/osprey'),firstEvents(r.trials[name].events,name))
          const {y}=t
          const original=z.rows[seat].ys.mist??r.b
          Object.assign(row,{original,link:t.link,y})
          total.second++;total.better+=+strict(base,y)
          total.gain+=+(!base.win&&y.win);total.lost+=+(base.win&&!y.win)
          total.novel+=+(!base.win&&!original.win&&!r.b.win&&y.win)
          console.log('battle',j,seat,first.round,q.r,+r.b.win,+base.win,+original.win,+y.win)
        }
        rows.push(row)
      }
      const item={chain,j,key,rows,total}
      save(root,tag,item,verify||done)
      chain=digest(item)
      if((j+1)%12===0||j+1===n)console.log(j+1,chain,JSON.stringify(total))
    }
  }finally{rt?.close();unlock()}
}
if(import.meta.main)run(process.argv[2]?.slice(2),Number(process.argv[3]))
