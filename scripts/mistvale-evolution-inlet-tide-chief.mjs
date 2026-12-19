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
const revision=version([...sources('mistvale-evolution-inlet-tide-chief.mjs')])
export const root=join(home,'tide-chief',revision)
import {root as parent} from './mistvale-evolution-inlet-tide-salvo.mjs'
import {wing} from './mistvale-evolution-inlet-tide-volley.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

export function command(P,v,b,spec){
  const {s,lord}=b
  if(!lord||lord.acted||!lord.hp||lord.z||lord.transport)return
  const target=b.foes.find(t=>t.u.type==='leader')?.u
  const goal=target??P.mapOf(s).spawns.find(t=>t.side&&t.type==='leader')
  if(!goal)return
  if(target){
    const shots=liveEdges(P,v,{s,friends:[lord]},target)
    const best=shots.sort((a,b)=>b.kill*30+b.dealt-a.kill*30-a.dealt)[0]
    if(best){
      if(best.p.hold)return {kind:'attack',id:lord.id,target:target.id,attack:best.attack}
      return P.v11Orders.move(lord,best.p)
    }
  }
  if(!lord.mp)return
  const start=P.distance(lord,goal)
  let score=-Infinity,step
  for(const p of P.moves(v,lord.id,false)){
    if(p.z||!p.path?.length||p.cost>lord.mp)continue
    const gap=P.distance(p,goal)
    if(gap>=start)continue
    if((!s.fog||P.explored(s,p))&&(P.wildAt?.(s,p)||P.defensePreview?.(s,lord,p)))continue
    const side=((p.x-lord.x)*(goal.y-lord.y)-(p.y-lord.y)*(goal.x-lord.x))/start
    const utility=-gap*8-.1*p.cost+spec.lane*side
    if(utility>score){step=p;score=utility}
  }
  if(step)return P.v11Orders.move(lord,step)
}
export function chief(model,q,spec){
  return (M,ctx,base,record)=>{
    const play=wing(model,q,spec)(M,ctx,base,record),P=masked(visible(M))
    return view=>{
      if(view.round<spec.join||view.round>q.at)return play(view)
      let turn,issued=0
      return {next(v=view){
        if(issued<14){
          const b=situation(P,v)
          const action=b&&command(P,v,b,spec)
          if(action){
            ctx.notify({stage:'chief',round:v.round,step:action.kind,action})
            issued++
            return action
          }
        }
        turn??=play(v)
        return turn.next(v)
      }}
    }
  }
}
export function run(limit,verify){
  const variants=[5,4,3,6].flatMap(join=>[0,2,-2,4].flatMap(lane=>
    [0,2,-1,4].map(flank=>({mode:'escort',cap:2,start:5,flank,join,lane,charge:true}))))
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
      const raw=rollout(M,mask,map,seat,arm,d,key,chief(model,{...q,flank:spec.flank,charge:spec.charge},spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='command/chief').map(t=>[t.round,t.step])}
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
