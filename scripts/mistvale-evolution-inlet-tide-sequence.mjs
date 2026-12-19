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
const revision=version([...sources('mistvale-evolution-inlet-tide-sequence.mjs')])
export const root=join(home,'tide-sequence',revision)
import {root as parent} from './mistvale-evolution-inlet-tide-hold.mjs'
import {saveForWing} from './mistvale-evolution-inlet-tide-hold.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {liveEdges} from './mistvale-evolution-inlet-ground-relay-policy.mjs'

// If several ranged units can already engage the same visible lord,
// try different roles first. Recompute after every move and strike.
export function shot(P,v,priority){
  const b=situation(P,v),lord=b?.foes.find(t=>t.u.type==='leader')?.u
  if(!lord)return
  const edges=liveEdges(P,v,b,lord)
  const spec=e=>priority.indexOf(b.friends.find(u=>u.id===e.id).type)
  const eligible=edges.filter(t=>spec(t)>=0)
  const e=eligible.sort((a,b)=>spec(a)-spec(b)||+(!!b.p.hold)-+(!!a.p.hold)||b.dealt-a.dealt)[0]
  if(!e)return
  const u=b.friends.find(t=>t.id===e.id)
  return e.p.hold?{kind:'attack',id:u.id,target:lord.id,attack:e.attack}:P.v11Orders.move(u,e.p)
}
export function sequence(model,q,spec){
  return (M,ctx,base,record)=>{
    const play=saveForWing(model,q,spec)(M,ctx,base,record),P=masked(visible(M))
    return view=>{
      const turn=play(view)
      if(view.round!==q.at)return turn
      let count=0,issued=0
      return {next(v=view){
        if(count>=spec.delay&&issued<12){
          const action=shot(P,v,spec.priority)
          if(action){
            ctx.notify({stage:'sequence',round:v.round,step:action.kind,action})
            issued++
            if(action.kind==='attack')count++
            return action
          }
        }
        const a=turn.next(v)
        if(a?.kind==='attack')count++
        return a
      }}
    }
  }
}
export function run(limit,verify){
  const roles=['priest','wispwing','mage']
  const orders=roles.flatMap(a=>roles.filter(b=>a!==b).map(b=>[a,b,...roles.filter(t=>t!==a&&t!==b)]))
  const variants=[2,0,4,1,-1].flatMap(flank=>[3,2].flatMap(delay=>orders.map(priority=>
    ({mode:'escort',type:'wispwing',cap:2,start:5,flank,delay,priority,charge:true}))))
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=variants.length)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {queue}=inputs(),model=loadZone(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const {map,seat,i,choices}=queue.find(t=>t.i===433011)
    const p=join(parent,'pass-2')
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
      const raw=rollout(M,mask,map,seat,arm,d,key,sequence(model,{...q,flank:spec.flank,charge:spec.charge},spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='command/sequence').map(t=>[t.round,t.step])}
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
