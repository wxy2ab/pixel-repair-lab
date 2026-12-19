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
import {open} from './mistvale-v138-ffa.mjs'
import * as data from './mistvale-evolution-inlet-lance-osprey-data.mjs'
import * as school from './mistvale-evolution-inlet-lance-osprey-school.mjs'
import * as scan from './mistvale-evolution-inlet-lance-osprey-scan.mjs'
import {driver,channel} from './mistvale-evolution-inlet-lance-osprey-live.mjs'
import {fresh,plan,spend,teach,totals,tally} from './mistvale-evolution-inlet-lance-osprey-train.mjs'
const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-trial.mjs')].sort())
export const root=join(home,'lance-osprey-trial',revision)
export const sealed=j=>existsSync(join(root,'closed-'+j+'.json'))

// Offline labels only. Replay the actual prefix on an isolated board.
// A game that ends while the leader lives is not counted as a loss here.
export function life(m,d,seat,off){
  const g=open(m.config)
  const turn=d.trace[off][1]*m.players+seat
  let id,attacked=false
  try{
    g.s.rng=g.s.rng>>>0
    eq(g.s.rng,d.combat)
    for(const [i,[k,r,a]] of d.trace.entries()){
      if(r*m.players+k>=turn+m.players)break
      eq([g.side,g.s.round],[k,r])
      if(i===off){
        eq(k,seat)
        id=g.s.units.find(u=>!u.side&&u.type==='leader').id
      }
      if(i>off&&a.kind==='attack'&&a.target===id)attacked=true
      assert.ok(g.act(a))
    }
    assert.ok(id!==undefined)
    const lord=g.s.units.find(u=>u.id===id&&u.hp>0)
    return {id,attacked,lost:!lord,hp:lord?.hp??0}
  }finally{g.dispose()}
}
export function proof(one,ref,seat,arm,t,view){
  const events=one.orders[seat].filter(e=>e.stage==='command/osprey')
  assert.ok(events.length&&events.length<=(arm==='initiative'?3:1))
  eq(new Set(events.map(t=>t.round)).size,events.length)
  const e=events[0],{action,...details}=view.pick
  eq([t.off,one.data.hash,ref.data.trace[t.off]],[view.offset,t.y.hash,[seat,e.round,e.proposed]])
  eq(e,{...details,stage:'command/osprey',offset:view.offset,round:view.round,arm,action,ctx:view.ctx,proposed:view.proposed})
  eq(one.data.trace.slice(0,t.off),ref.data.trace.slice(0,t.off))
  for(const x of events){
    eq(x.arm,arm)
    eq(one.data.trace[x.offset],[seat,x.round,x.action])
    assert.notDeepEqual(x.proposed,x.action)
    if(x.kind==='focus')assert.ok(x.kill>=.65&&x.action.kind==='attack')
    else assert.ok(x.before.load>x.after.load&&x.action.kind==='move')
  }
  const second=one.orders[seat].filter(e=>e.stage==='command/osprey-second')
  for(const x of second){
    eq(one.data.trace[x.offset],[seat,x.round,x.action])
    assert.ok(events.some(t=>t.kind==='focus'&&t.offset+1===x.offset&&t.action.target===x.action.target&&
      t.action.id!==x.action.id&&t.pool.includes(x.action.id)))
  }
  return {events,second,link:t.link}
}
async function prepare(j,mode,stop){
  const last=Math.min(limit,j+school.plan.step)
  while(!has(last-1)){
    if(mode!=='follow')throw Error('Waiting for controls '+last)
    await wait(60000)
    if(stop())return
  }
  if(!data.sealed(last-1))await data.run('run',last)
  if(stop())return
  if(!school.ready(last))school.run('run',last)
  if(!stop())scan.run('run',last)
}
export async function run(mode,n){
  const verify=['verify','replay'].includes(mode)
  const {from}=scan.plan
  assert.ok((verify||mode==='run'||mode==='follow')&&Number.isInteger(n)&&n>from&&n<=limit)
  const unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const protocol={revision,from,limit,split:'search',scan:digest(scan.plan),control:digest(setup()),
      rule:'All seats fixed before scoring a map. Same openings, only one player modified per match. Learned schedule and player see exclusively paid full results; incomplete results pay but never update the player. All terminal comparisons reported separately.'}
    eq([scan.plan.split,setup().split],['search','search'])
    save(root,'plan',protocol,verify);console.log(root)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(protocol),up=protocol.scan,net
    const model=fresh(),total=totals(),parts={}
    for(let j=from;j<n;j++){
      if(stop())return
      const done=sealed(j),readonly=done||verify,tag='closed-'+j
      if(verify)assert.ok(done)
      if(!scan.sealed(j)){
        assert.ok(!readonly&&j===school.checkpoint(j))
        rt?.close();rt=null
        await prepare(j,mode,stop)
        if(stop())return
      }
      const src=source(j),{m,stamp}=src,entry=get(scan.root,tag)
      const group=school.checkpoint(j)
      if(!net||j===group)net=school.read(group).full
      eq([entry.chain,entry.j,entry.stamp,entry.net,entry.group],[up,j,stamp,digest(net),group])
      up=digest(entry)
      const d=join(root,'map-'+j)
      const proposals=src.rows.map(({b,seat})=>plan(model,entry.seats[seat],b))
      const ticket={j,up,chain,proposals,model:digest(model),stamp}
      save(d,'ticket',ticket,readonly)
      const key=digest(ticket),records=[]
      let ref
      for(const {b,seat} of src.rows){
        const offers=entry.seats[seat],p=proposals[seat],ys={keep:b},trials={}
        if(p.queue.length&&!done)console.log('seat',j,seat,p.arm,p.queue.join(','))
        for(const arm of p.queue){
          if(stop())return
          rt??=runtime();ref??=control(src)
          const t=trial(rt,d,key,m,ref,seat,arm,driver,{net,arm},readonly&&!verify?'verify':mode)
          eq(t.b,b)
          const {one}=verified(d,key,m,seat,arm)
          const view=offers[channel(arm)]
          const q=proof(one,ref,seat,arm,t,view)
          const before=life(m,ref.data,seat,t.off),after=life(m,one.data,seat,t.off)
          eq(before.id,after.id)
          trials[arm]={...q,before,after}
          ys[arm]=t.y
          if(!done)console.log('battle',j,seat,arm,view.pick.kind,t.off,+before.lost,+after.lost,+b.win,+t.y.win,t.y.actions)
        }
        const fixed=[...new Set(Object.values(p.map))].filter(k=>k!=='keep')
        const r={b,seat,p,offers,trials,ys,learned:spend(b,ys,p.queue),fixed:spend(b,ys,fixed),long:spend(b,ys,fixed.reverse())}
        if(mode==='replay'&&j===n-1){
          rt??=runtime()
          const out=game(rt,m,seat,driver,{net,arm:'auto',player:model.player})
          eq([out.data.hash,audit(rt,m,out,seat).repairs],[ys[p.map[p.arm]??'keep'].hash,0])
        }
        records.push(r)
      }
      for(const r of records){
        teach(model,r)
        tally(total,r);tally(parts[m.players]??=totals(),r)
      }
      save(d,'model',model,readonly)
      const item={j,key,up,chain,records,model:digest(model),total,parts}
      save(root,tag,item,readonly)
      chain=digest(item)
      if(!done)console.log('closed',j,chain,total.seats,total.games,total.base,total.auto.wins,total.attainable)
    }
    if(n===limit)save(root,'summary',{chain,total,parts},verify)
    console.log(n,chain,JSON.stringify(total))
  }finally{rt?.close();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.slice(2),Number(process.argv[3]??limit))
