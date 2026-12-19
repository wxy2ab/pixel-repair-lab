// One rotating physical seat on every multiplayer Shoal SEARCH board.
// No outcome-dependent targeting. Keep every branch, including duplicates.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {constants,setPriority} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {limit,source,has,control,setup} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,audit} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {trial} from './mistvale-evolution-inlet-lance-panel.mjs'
import {contact,options} from './mistvale-evolution-inlet-lance-starling-contact.mjs'
import {create,learn,play,driver,queue,replay} from './mistvale-evolution-inlet-lance-starling-command.mjs'

const eq=assert.deepEqual
export const revision=version([...sources('mistvale-evolution-inlet-lance-starling-loop.mjs')].sort())
export const root=join(home,'lance-starling-loop',revision)
export function first({M,mask},m,seat,base){
  const g=open(m.config)
  try{
    eq([g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),base.repairs],[base.combat,m.terrain,[]])
    let last=0
    for(const [off,[k,r,a]] of base.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(k===seat&&r>=4&&r!==last){
        last=r
        const v=g.view()
        v.config.seed=0
        const f=mask.wrap(s=>({next:()=>contact(M,s)}))(v).next(v)
        if(f)return {off,f,prefix:digest(base.trace.slice(0,off))}
      }
      assert.ok(g.act(a))
    }
    return null
  }finally{g.dispose()}
}
export function evidence(m,one,t,view,arm){
  const {seat,b,y,off,link}=t,data=one.data
  assert.ok(m.seats.includes(seat))
  eq([digest(data.trace.slice(0,view.off)),data.hash],[view.prefix,y.hash])
  const events=one.orders[seat].filter(e=>e.stage==='command/starling')
  if(off!==null)assert.ok(off>=view.off&&events.length&&events[0].offset<=off)
  else eq(b,y)
  const byTurn={}
  for(const e of events){
    eq([data.trace[e.offset],e.arm],[[seat,e.round,e.action],arm])
    assert.ok(e.offset>=view.off&&e.round>=view.f.round)
    byTurn[e.round]=(byTurn[e.round]??0)+1
    assert.ok(byTurn[e.round]<={crown:6,isolate:4,shield:3}[arm])
  }
  return {off,y,events,link}
}
export function rotate(m,counts){
  if(m.players===2)return null
  const key=[m.players,m.config.victory,Number(!!m.config.townLimits?.actions)].join('/')
  const n=counts[key]??0
  counts[key]=n+1
  return n%m.players
}
export async function run(mode,n=limit){
  assert.ok(['run','verify','replay','follow'].includes(mode)&&Number.isInteger(n)&&n>0&&n<=limit)
  const verify=['verify','replay'].includes(mode),unlock=verify?()=>{}:lock(root)
  let rt
  try{
    const p=setup()
    eq(p.split,'search')
    const plan={revision,split:'search',parent:digest(p),limit,options,pilot:132,
      rule:'Cycle a seat within size, objective and action quota type. Freeze at first public contact. All other seats Shoal. Charge all trials separately. Train after each board.'}
    save(root,'plan',plan,verify)
    console.log(root)
    rt=runtime()
    const model=create(),stop=()=>!verify&&existsSync(join(root,'STOP')),counts={}
    let chain=digest(plan),games=0,commands=0
    for(let j=0;j<n;j++){
      if(stop())return
      const tag='closed-'+j,closed=existsSync(join(root,tag+'.json'))
      if(verify)assert.ok(closed)
      while(!has(j)){
        if(stop())return
        if(mode!=='follow'||closed)throw Error('Unsealed control '+j)
        await wait(30000)
      }
      const src=source(j),{m,stamp}=src,seat=rotate(m,counts)
      let key=null,record=null
      if(seat!==null){
        const ref=control(src),d=join(root,'map-'+j)
        eq(audit(rt,m,ref).repairs,0)
        const view=first(rt,m,seat,ref.data),f=view?.f,live=play(model,f),b=src.rows[seat].b
        const ranking=queue(model,f,b),ticket={chain,j,m,seat,stamp,policy:digest(model),view,live,b,ranking}
        save(d,'ticket',ticket,closed||verify)
        key=digest(ticket)
        const trials={},results={base:b}
        for(const arm of ranking){
          if(stop())return
          const t=trial(rt,d,key,m,ref,seat,arm,driver,{arm},closed&&!verify?'verify':mode)
          eq(t.b,b)
          const {one}=verified(d,key,m,seat,arm)
          trials[arm]=evidence(m,one,t,view,arm)
          results[arm]=t.y;games++;commands+=t.y.actions
          if(!closed)console.log(j,seat,arm,+b.win,+t.y.win,t.y.rounds,trials[arm].events.length)
        }
        if(!view)for(const a of options)results[a]=b
        if(mode==='replay'){
          const {game}=await import('./mistvale-evolution-inlet-ladder-arena-game.mjs')
          const rollout=game(rt,m,seat,driver,{policy:model})
          eq(rollout.data.hash,results[live].hash)
          eq(audit(rt,m,rollout,seat).repairs,0)
        }
        const runs={fixed:replay(b,results,view?options:[]),auto:replay(b,results,ranking)}
        record={seat,live,b,results,trials,runs,goal:m.config.victory,players:m.players,view}
        learn(model,f,b,results,ranking[0])
        save(d,'model',model,closed||verify)
      }
      const item={chain,j,i:m.i,stamp,key,record,policy:digest(model),games,commands}
      save(root,tag,item,closed||verify)
      chain=digest(item)
      if((j+1)%12===0)console.log('through',j+1,games,commands)
    }
    if(n===limit)save(root,'summary',{chain,games,commands,counts,policy:digest(model)},verify)
  }finally{rt?.close();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  await run(process.argv[2]?.slice(2),process.argv[3]?Number(process.argv[3]):undefined)
}
