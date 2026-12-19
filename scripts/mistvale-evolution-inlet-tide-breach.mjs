// Focus a second search on the best pre-promotion approach.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {rollout} from './mistvale-evolution-inlet-advance-pilot.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {inputs} from './mistvale-evolution-inlet-tide-strike-early.mjs'
import {loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-breach.mjs')])
export const root=join(home,'tide-breach',revision)
import {root as parent} from './mistvale-evolution-inlet-tide-salvo.mjs'
import {wing} from './mistvale-evolution-inlet-tide-volley.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

// A melee attacker blocked by a ring of guards can still engage the
// support line. Never divert a unit with a direct shot on the lord.
export function screen(P,v,priority){
  const b=situation(P,v),lord=b?.foes.find(t=>t.u.type==='leader')?.u
  if(!lord)return
  const ring=b.foes.filter(t=>P.distance(t.u,lord)===1)
  if(ring.length<4)return
  const crew=b.friends.filter(u=>!u.acted&&P.stats(u).reach===1&&P.distance(u,lord)<=u.mp+2)
  if(!crew.length)return
  const group={...b,friends:crew}
  const direct=new Set(liveEdges(P,v,group,lord).map(t=>t.id))
  const choices=[]
  for(const {u:t} of ring){
    const r=P.stats(t)
    for(const e of liveEdges(P,v,group,t)){
      if(direct.has(e.id))continue
      const score=e.dealt+e.kill*30-.2*e.taken-3*e.loss-.02*e.p.cost+
        (priority==='range'?5*r.reach:priority==='breach'?-t.hp:priority==='wall'?t.hp:0)
      choices.push({t,e,score})
    }
  }
  const best=choices.sort((a,b)=>b.score-a.score)[0]
  if(!best)return
  const {t,e}=best,u=crew.find(a=>a.id===e.id)
  const action=e.p.hold?{kind:'attack',id:u.id,target:t.id,attack:e.attack}:P.v11Orders.move(u,e.p)
  return {action,target:t.id,step:action.kind}
}
export function breach(model,q,spec){
  return (M,ctx,base,record)=>{
    const play=wing(model,q,spec)(M,ctx,base,record),P=masked(visible(M))
    return view=>{
      if(view.round!==q.at)return play(view)
      const turn=play(view)
      let fires=0,count=0
      return {next(v=view){
        if(fires>=spec.delay&&count<6){
          const e=screen(P,v,spec.priority)
          if(e){
            count++
            ctx.notify({stage:'breach',round:v.round,...e})
            return e.action
          }
        }
        const a=turn.next(v)
        if(a?.kind==='attack')fires++
        return a
      }}
    }
  }
}
export function run(limit,verify){
  const variants=[0,2,-1,4].flatMap(flank=>[0,1,2,3].flatMap(delay=>
    ['range','wall','breach','exchange'].map(priority=>({mode:'escort',cap:2,start:5,flank,delay,priority,charge:true}))))
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=variants.length)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {queue}=inputs(),model=loadZone(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const {map,seat,i,choices}=queue.find(t=>t.i===433011)
    const p=join(parent,'pass-1')
    const ref=verified(p,digest(get(p,'plan')),map,seat,'wing')
    eq(get(p,'done').link,ref.link)
    const q=choices[0].q,plan={revision,split:'search',i,seat,q,ref:ref.link,variants,model:digest(model)}
    save(root,'plan',plan,verify);console.log(root)
    let chain=digest(plan)
    for(let j=1;j<=limit;j++){
      const d=join(root,'pass-'+j),done=existsSync(join(d,'done.json'))
      if(verify)assert.ok(done)
      if(!verify&&existsSync(join(root,'STOP')))return
      const spec=variants[j-1],arm='wing',ticket={chain,j,spec,i,seat},key=digest(ticket)
      save(d,'plan',ticket,verify||done)
      const raw=rollout(M,mask,map,seat,arm,d,key,breach(model,{...q,flank:spec.flank,charge:spec.charge},spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='command/breach').map(t=>[t.round,t.step])}
      save(d,'done',page,verify||done);chain=digest(page)
      console.log(JSON.stringify([j,spec,page.foe,raw.y.win,page.changes]))
      if(raw.y.win||j===variants.length){
        save(root,'summary',{i,seat,j,chain,link,y:raw.y},verify);break
      }
    }
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main){
  assert.ok(['--run','--verify'].includes(process.argv[3]))
  run(Number(process.argv[2]),process.argv[3]==='--verify')
}
