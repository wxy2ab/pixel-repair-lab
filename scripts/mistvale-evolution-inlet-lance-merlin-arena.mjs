// All Shoal SEARCH. One physical seat per map, balanced within each
// regime. Replay to a public offer, then run full native counterfactuals.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {limit,source,has,control,setup} from './mistvale-evolution-inlet-lance-control.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {runtime,audit,game} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {weights,ready,plan as school} from './mistvale-evolution-inlet-lance-merlin-school.mjs'
import {prior} from './mistvale-evolution-inlet-lance-merlin-field.mjs'
import {offer} from './mistvale-evolution-inlet-lance-merlin-moves.mjs'
import {driver} from './mistvale-evolution-inlet-lance-merlin-live.mjs'
import {unique} from './mistvale-evolution-inlet-lance-merlin-route.mjs'
import {create,plan as propose,update,spend} from './mistvale-evolution-inlet-lance-merlin-search.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-arena.mjs')].sort())
export const root=join(home,'lance-merlin-arena',revision)
export const signed=j=>existsSync(join(root,'closed-'+j+'.json'))
export const from=48
export const versionFor=j=>Math.floor(j/school.step)*school.step
export function rotate(counts,m){
  const key=[m.players,m.config.victory,Number(!!m.config.townLimits?.actions)].join('/')
  const n=counts[key]??0
  counts[key]=n+1
  return n%m.players
}
export function first(rt,m,ref,seat,net){
  let last=0,previous,old
  return replay(rt.M,rt.mask,m,ref.data,
    (k,r,a,start)=>k===seat&&r<=20&&(start||a.kind==='move'),
    (v,a,offset,k,r)=>{
      if(last!==r){
        old=r===last+1?previous:undefined
        previous=prior(rt.M,v);last=r
      }
      const p=offer(rt.M,v,a,net,old)
      if(!p)return
      return {offset,ctx:p.ctx,proposed:a,cover:p.cover.action,push:p.push.action,
        prefix:digest(ref.data.trace.slice(0,offset))}
    })
}
export function evidence(one,seat,t,view,arm){
  const {off,link,y}=t,{data}=one
  const events=one.orders[seat].filter(e=>e.stage==='command/merlin')
  assert.ok(events.length>0&&events.length<=(arm==='follow'?4:1))
  eq([off,events[0].offset,digest(data.trace.slice(0,off)),data.hash],[view.offset,off,view.prefix,y.hash])
  eq([events[0].proposed,events[0].ctx],[view.proposed,view.ctx])
  const branch=arm==='follow'?(view.ctx.foes||view.ctx.guards>0?'cover':'push'):arm
  eq([events[0].branch,events[0].action],[branch,view[branch]])
  eq(new Set(events.map(e=>e.round)).size,events.length)
  for(const e of events){
    eq([e.arm,e.action.id,data.trace[e.offset]],[arm,e.proposed.id,[seat,e.round,e.action]])
    assert.notDeepEqual([e.action.x,e.action.y],[e.proposed.x,e.proposed.y])
    assert.ok(e.round>=3&&e.round<=20)
  }
  return {y,off,events,link}
}
export function accumulate(t,s){
  const {b,selections,results,runs,view,trials}=s
  t.maps++;t.offers+=+!!view;t.control+=+b.win
  for(const k of ['auto','cover','push','follow']){
    const arm=selections[k],y=results[arm],u=t[k]??={wins:0,gain:0,lost:0,changed:0,timeout:0}
    u.wins+=+y.win;u.gain+=+(!b.win&&y.win);u.lost+=+(b.win&&!y.win)
    u.changed+=+(y.hash!==b.hash);u.timeout+=+y.timeout
  }
  for(const k of ['fixed','learned']){
    const r=runs[k],u=t[k]??={hits:0,again:0,rescued:0,spent:0,cap:0}
    u.hits+=+(r.hits.length>0);u.again+=Math.max(0,r.hits.length-1)
    u.rescued+=+(!b.win&&r.win);u.spent+=r.spent;u.cap+=r.cap
  }
  t.games+=Object.keys(trials).length
  t.rescuable+=+(!b.win&&Object.values(results).some(y=>y.win))
  for(const x of Object.values(trials))t.orders+=x.y.actions
}
export function totals(){return {maps:0,offers:0,control:0,games:0,orders:0,rescuable:0}}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  assert.ok((verify||mode==='run'||mode==='follow')&&Number.isInteger(n)&&n>from&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const controls=setup()
    eq([school.split,controls.split],['search','search'])
    const plan={revision,split:'search',controls:digest(controls),school:digest(school),from,limit,
      rule:'Score first eligible move. Rotate before outcomes. Train from complete branches only after play. One-step same-coordinate proposals share the native game. Follow changes at most four turns. Budget diagnostic two control lengths.'}
    save(root,'plan',plan,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const model=create(),counts={},total=totals()
    let chain=digest(plan),net
    for(let j=from;j<n;j++){
      if(stop())return
      const done=signed(j),readonly=done||verify,group=versionFor(j)
      if(verify)assert.ok(done,'Unsealed experiment '+j)
      while(!has(j)||!ready(group)){
        if(mode!=='follow'||readonly)throw Error('Unsealed input '+j)
        await wait(45000)
        if(stop())return
      }
      if(!net||group===j)net=weights(group)
      rt??=runtime()
      const src=source(j),{m,stamp}=src,seat=rotate(counts,m),ref=control(src),b=src.rows[seat].b
      const d=join(root,'map-'+j)
      const view=first(rt,m,ref,seat,net),p=propose(model,view?.ctx,b)
      const ticket={j,chain,seat,stamp,i:m.i,group,net:digest(net),policy:digest(model),view,b,p}
      save(d,'ticket',ticket,readonly)
      const key=digest(ticket),trials={},results={keep:b}
      if(!done)console.log('ticket',j,seat,p.arm,p.queue.join(','),view?.offset)
      for(const arm of p.queue){
        if(stop())return
        const t=trial(rt,d,key,m,ref,seat,arm,driver,{arm,net},readonly&&!verify?'verify':mode)
        eq(t.b,b)
        const {one}=verified(d,key,m,seat,arm)
        trials[arm]=evidence(one,seat,t,view,arm)
        results[arm]=t.y
        if(!done)console.log('game',j,seat,arm,+b.win,+t.y.win,t.y.rounds,t.y.actions,trials[arm].events.length)
      }
      const selections={auto:p.arm,cover:view?'cover':'keep',push:view?(view.ctx.both?'cover':'push'):'keep',
        follow:view?'follow':'keep'}
      if(mode==='replay'){
        const out=game(rt,m,seat,driver,{net,arm:'auto',table:model.player})
        eq([out.data.hash,audit(rt,m,out,seat).repairs],[results[p.arm].hash,0])
      }
      const runs={fixed:spend(b,results,view?unique(view.ctx):[]),learned:spend(b,results,p.queue)}
      const record={seat,players:m.players,goal:m.config.victory,b,view,selections,trials,results,runs}
      update(model,view?.ctx,b,p,results)
      accumulate(total,record)
      save(d,'model',model,readonly)
      const item={j,chain,key,stamp,record,total,policy:digest(model)}
      save(root,'closed-'+j,item,readonly)
      chain=digest(item)
      if(!done)console.log('closed',j,chain,JSON.stringify(total))
    }
    if(n===limit)save(root,'summary',{chain,total,policy:digest(model),counts},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
