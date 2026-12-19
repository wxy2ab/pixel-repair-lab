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
const revision=version([...sources('mistvale-evolution-inlet-tide-stock.mjs')])
export const root=join(home,'tide-stock',revision)
import {root as parent} from './mistvale-evolution-inlet-tide-salvo.mjs'
import {wing} from './mistvale-evolution-inlet-tide-volley.mjs'
import {chief} from './mistvale-evolution-inlet-tide-chief.mjs'
// Use the otherwise occupied town action several rounds ahead of a
// shortfall. Keep the sanctum upgrade and the subsequent refill slots.
export function prepare(M,v,spec){
  if(!v.eco||v.round<2||v.round>5)return
  const s=M.v4Visible(v)
  let a
  if(v.round===2){
    a=spec.prep==='brew'?{kind:'economy',op:'craft',type:'hawkbrew'}:
      {kind:'economy',op:'sell',type:spec.prep,amount:spec.prep==='stone'?5:3}
  }else if(v.round===3)a={kind:'economy',op:'capital',type:'haven'}
  else{
    const index=s.eco.sites.findIndex(t=>t&&!t.side&&t.type==='sanctum'&&t.level<3)
    if(index<0)return
    a={kind:'economy',op:'upgrade',index,type:'sanctum',branch:1}
  }
  if(M.economy.quote(s,a))return a
}
export function planAhead(model,q,spec){
  return (M,ctx,base,record)=>{
    const policy=(spec.join?chief:wing)(model,q,spec)(M,ctx,base,record)
    return view=>{
      let turn,once=false
      return {next(v=view){
        if(!once){
          once=true
          let action=prepare(M,v,spec)
          if(spec.prep==='brew'&&v.round===q.at&&v.bag.hawkbrew){
            const s=M.v4Visible(v)
            const crew=s.units.filter(u=>!u.side&&u.hp>0&&!u.acted&&u.type==='wispwing'&&M.usable(s,u,'hawkbrew'))
            const target=s.units.find(u=>u.side&&u.type==='leader')??M.mapOf(s).spawns.find(t=>t.side&&t.type==='leader')
            const unit=target&&crew.sort((a,b)=>M.distance(a,target)-M.distance(b,target))[0]
            if(unit)action=M.v11Orders.item(unit,'hawkbrew')
          }
          if(action){
            ctx.notify({stage:'stock',step:action.op??'tonic',round:v.round,action})
            return action
          }
        }
        turn??=policy(v)
        return turn.next(v)
      }}
    }
  }
}
export function run(limit,verify){
  const variants=[5,6,4].flatMap(start=>['metal','brew','stone'].flatMap(prep=>[0,5].flatMap(join=>
    [0,2,-1,4,-2].map(flank=>({mode:'escort',cap:prep==='brew'?2:5,start,flank,join,lane:0,charge:true,prep})))))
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
      const raw=rollout(M,mask,map,seat,arm,d,key,planAhead(model,{...q,flank:spec.flank,charge:spec.charge},spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='command/stock').map(t=>[t.round,t.step])}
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
