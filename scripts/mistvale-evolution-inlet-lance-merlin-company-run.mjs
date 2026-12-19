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
import {read,sealed,plan as cadence} from './mistvale-evolution-inlet-lance-merlin-cadence.mjs'
import {rotate,versionFor,from} from './mistvale-evolution-inlet-lance-merlin-arena.mjs'
import {spend} from './mistvale-evolution-inlet-lance-merlin-search.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {driver,keys,pick,arms} from './mistvale-evolution-inlet-lance-merlin-company.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-merlin-company-run.mjs')].sort())
export const root=join(home,'lance-merlin-company',revision)
export const signed=j=>existsSync(join(root,'closed-'+j+'.json'))
export function create(){return {player:{},search:{},dry:0,explore:0,steps:0}}
function bins(c,b){return keys(c).map(k=>Number(b.win)+'/'+k)}
export function plan(s,c,b){
  // Only the search order sees the incumbent result. Play chooses at R1.
  const arm=pick(s.player,c),slots=bins(c,b),explore=s.dry>=3
  const bid=a=>slots.reduce((sum,key)=>{
    const r=s.search[key]?.[a]
    return sum+(.6+(r?.hits??0))/(4+(r?.paid??0))
  },0)
  const queue=arms.slice().sort((a,b)=>bid(b)-bid(a))
  if(explore){
    const top=arms[s.explore%arms.length]
    queue.unshift(...queue.splice(queue.indexOf(top),1))
  }
  return {arm,queue,explore}
}
export function teach(s,c,b,p,ys){
  eq(p,plan(s,c,b))
  assert.ok(b.actions&&arms.every(a=>ys[a]?.actions))
  for(const arm of arms){
    const y=ys[arm],flip=+y.win- +b.win
    const value=flip-.18*(+y.timeout- +b.timeout)+
      .08*(y.win&&b.win?+strict(b,y)- +strict(y,b):0)
    for(const k of keys(c)){
      const row=s.player[k]??={},u=row[arm]??={value:0,n:0,flips:0}
      u.value+=value;u.n++;u.flips+=Math.abs(flip)
    }
    for(const k of bins(c,b)){
      const row=s.search[k]??={},u=row[arm]??={hits:0,paid:0}
      u.hits+=+strict(b,y);u.paid+=y.actions/b.actions
    }
  }
  s.steps++;s.explore+=+p.explore
  s.dry=strict(b,ys[p.queue[0]])?0:s.dry+1
}
export function evidence(one,ref,seat,t,arm){
  const {off,link,y}=t,{data}=one
  const events=one.orders[seat].filter(e=>e.stage==='command/merlin-company')
  eq([events[0]?.offset??null,data.hash],[off,y.hash])
  if(off===null)eq(data.trace,ref.data.trace)
  else{
    eq(data.trace.slice(0,off),ref.data.trace.slice(0,off))
    eq(ref.data.trace[off],[seat,events[0].round,events[0].proposed])
  }
  assert.ok(events.length<=2)
  eq(new Set(events.map(e=>e.round)).size,events.length)
  for(const e of events){
    eq([e.arm,e.action.kind,data.trace[e.offset]],[arm,'move',[seat,e.round,e.action]])
    assert.ok(e.round>=3&&e.round<=20&&Number.isFinite(e.score))
    assert.ok(['shift','shield'].includes(e.kind)&&(arm==='joint'||arm===e.kind))
    assert.ok(['end','move'].includes(e.proposed.kind))
    if(e.kind==='shift')eq(e.action.id,e.proposed.id)
    else assert.ok(e.action.id!==e.target&&e.direct+e.future>0)
    assert.notDeepEqual([e.action.id,e.action.x,e.action.y],[e.proposed.id,e.proposed.x,e.proposed.y])
  }
  return {y,off,events,link}
}
export function accumulate(t,r){
  const {b,p,trials,results,runs}=r
  t.maps++;t.control+=+b.win
  t.rescuable+=+(!b.win&&arms.some(a=>results[a].win))
  for(const k of ['auto',...arms]){
    const a=k==='auto'?p.arm:k,y=results[a]
    const z=t[k]??={wins:0,gain:0,lost:0,changed:0,better:0,timeout:0,shift:0,shield:0,direct:0}
    z.wins+=+y.win;z.gain+=+(!b.win&&y.win);z.lost+=+(b.win&&!y.win)
    z.changed+=+(y.hash!==b.hash);z.better+=+strict(b,y);z.timeout+=+y.timeout
    for(const e of trials[a]?.events??[]){z[e.kind]++;z.direct+=+(e.direct>0)}
    if(k!=='auto'){t.games++;t.orders+=y.actions}
  }
  for(const k of ['fixed','learned']){
    const x=runs[k],z=t[k]??={hits:0,again:0,rescued:0,spent:0,cap:0}
    z.hits+=+(x.hits.length>0);z.again+=Math.max(0,x.hits.length-1)
    z.rescued+=+(!b.win&&x.win);z.spent+=x.spent;z.cap+=x.cap
  }
}
export function totals(){return {maps:0,control:0,games:0,orders:0,rescuable:0}}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  assert.ok((verify||mode==='run'||mode==='follow')&&Number.isInteger(n)&&n>from&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const controls=setup()
    eq([cadence.split,controls.split],['search','search'])
    const protocol={revision,split:'search',controls:digest(controls),cadence:digest(cadence),from,limit,
      rule:'Rotate one seat. Preselect player before scores. Run each arm to completion on same map. Learn from full panels. Two control lengths diagnostic.'}
    save(root,'plan',protocol,verify)
    console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const model=create(),counts={},total=totals()
    let chain=digest(protocol),net
    for(let j=from;j<n;j++){
      if(stop())return
      const done=signed(j),readonly=done||verify,group=versionFor(j)
      if(verify)assert.ok(done,'Unsealed experiment '+j)
      while(!has(j)||!sealed(group)){
        if(mode!=='follow'||readonly)throw Error('Unsealed input '+j)
        await wait(45000)
        if(stop())return
      }
      if(!net||group===j)net=read(group).travel
      rt??=runtime()
      const src=source(j),{m,stamp}=src,seat=rotate(counts,m),ref=control(src),b=src.rows[seat].b
      const d=join(root,'map-'+j)
      const p=plan(model,m.config,b)
      const ticket={j,chain,seat,stamp,i:m.i,group,net:digest(net),policy:digest(model),b,p}
      save(d,'ticket',ticket,readonly)
      const key=digest(ticket),trials={},results={keep:b}
      if(!done)console.log('ticket',j,seat,p.arm,p.queue.join(','))
      for(const arm of p.queue){
        if(stop())return
        const t=trial(rt,d,key,m,ref,seat,arm,driver,{arm,net},readonly&&!verify?'verify':mode)
        eq(t.b,b)
        const {one}=verified(d,key,m,seat,arm)
        trials[arm]=evidence(one,ref,seat,t,arm)
        results[arm]=t.y
        if(!done)console.log('game',j,seat,arm,+b.win,+t.y.win,t.y.rounds,t.y.actions,trials[arm].events.length)
      }
      if(mode==='replay'){
        const out=game(rt,m,seat,driver,{net,arm:'auto',table:model.player})
        eq([out.data.hash,audit(rt,m,out,seat).repairs],[results[p.arm].hash,0])
      }
      const runs={fixed:spend(b,results,arms),learned:spend(b,results,p.queue)}
      const record={seat,players:m.players,goal:m.config.victory,b,p,trials,results,runs}
      teach(model,m.config,b,p,results)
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
