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
const revision=version([...sources('mistvale-evolution-inlet-tide-mobilize.mjs')])
export const root=join(home,'tide-mobilize',revision)
import {root as parent} from './mistvale-evolution-inlet-tide-hold.mjs'
import {saveForWing} from './mistvale-evolution-inlet-tide-hold.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {command} from './mistvale-evolution-inlet-tide-chief.mjs'
// Release the leader only after the last planned purchase. Budget the
// commands for two extra marches and save the assault turn for surge.
export function mobilize(model,q,spec){
  return (M,ctx,base,record)=>{
    const play=saveForWing(model,q,spec)(M,ctx,base,record),P=masked(visible(M))
    return view=>{
      const turn=play(view)
      if(view.round<6||view.round>q.at)return turn
      let issued=0,wait=view.round===6
      return {next(v=view){
        if(wait){wait=false;return turn.next(v)}
        if(issued<15){
          const b=situation(P,v),u=b?.lord,pool=v.commands[0]
          if(u&&!u.acted&&u.hp>0){
            let action
            if(spec.march.includes(v.round)&&!pool.used&&pool.points>=2&&u.mp<=2&&
                P.recipients(v,u.id,'march').some(a=>a.id===u.id))action={kind:'order',order:'march',id:u.id}
            else action=command(P,v,b,spec)
            if(action){
              issued++
              ctx.notify({stage:'mobilize',step:action.order??action.kind,round:v.round,action})
              return action
            }
          }
        }
        return turn.next(v)
      }}
    }
  }
}
export function run(limit,verify){
  const variants=[[6,8],[7,8],[6,7,8],[6,7]].flatMap(march=>[0,2,-2,4,-4].flatMap(lane=>
    [2,0,1,-1].map(flank=>({mode:'escort',type:'wispwing',cap:2,start:5,flank,lane,march,charge:true}))))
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
      const raw=rollout(M,mask,map,seat,arm,d,key,mobilize(model,{...q,flank:spec.flank,charge:spec.charge},spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='command/mobilize').map(t=>[t.round,t.step])}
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
