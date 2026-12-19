// SEARCH-only procurement variants on the remaining escort loss.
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
import {driver} from './mistvale-evolution-inlet-tide-march.mjs'
import {root as scout,loadZone} from './mistvale-evolution-inlet-tide-scout.mjs'
import {reach} from './mistvale-evolution-inlet-tide-reach-policy.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-tide-volley.mjs')])
export const root=join(home,'tide-volley',revision)
// Change only the reinforcement budget before handing off to the same march.
export function reinforce(M,v,cap,sold){
  if(v.round<2||v.round>cap||v.side||!v.eco)return
  const s=M.v4Visible(v),type='wispwing'
  if(!M.recruitTypes(s).includes(type))return
  const cells=M.recruitCells(v).filter(p=>!p.z&&(!s.fog||M.explored(s,p)))
  if(!cells.length)return
  const cost=M.stats(M.twilightUnit(s,{type,side:0,branch:0})).cost
  const need=cost-s.gold[0]
  if(need<=0){
    const {x,y}=cells[0]
    return {kind:'recruit',type,x,y,z:0}
  }
  if(sold||M.townBlocked(s,'trade'))return
  const stock=M.ecoStock(s,0)
  for(const amount of [1,3,5])for(const type of ['stone','metal']){
    const a={kind:'economy',op:'sell',amount,type}
    if(stock[type]>=amount+3&&M.economy.quote(s,a)?.gold>=need)return a
  }
}
export function wing(model,q,{mode,cap,start}){
  return (M,ctx,base,record)=>{
    const play=driver(model,{...q,start},mode)(M,ctx,base,record)
    return view=>{
      let turn,sold=false,bought=false
      return {next(v=view){
        if(!turn&&!bought){
          const action=reinforce(M,v,cap,sold)
          if(action){
            sold=action.kind==='economy';bought=!sold
            ctx.notify({stage:'volley',step:sold?'sell':'recruit',round:v.round,action})
            return action
          }
        }
        if(v.round>=start){
          const e=reach(M,v,'joint')
          if(e){ctx.notify({stage:'volley',round:v.round,...e});return e.action}
        }
        turn??=play(v)
        return turn.next(v)
      }}
    }
  }
}
export function run(limit,verify){
  const variants=[6,5,7].flatMap(start=>['escort','raid','left','scout','right','guard'].flatMap(mode=>
    [2,4,6].map(cap=>({mode,cap,start}))))
  assert.ok(Number.isInteger(limit)&&limit>0&&limit<=variants.length)
  const release=verify?()=>{}:lock(root)
  let mask,undo
  try{
    const {queue}=inputs(),model=loadZone(),M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    const {map,seat,i,choices}=queue.find(t=>t.i===433011)
    const p=join(scout,'pass-3',i+'-'+seat)
    const ref=verified(p,digest(get(p,'plan')),map,seat,'escort')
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
      const raw=rollout(M,mask,map,seat,arm,d,key,wing(model,q,spec),ref,null,verify,done)
      const {one,receipt,link}=verified(d,key,map,seat,arm)
      eq([receipt.hash,link,receipt.repairs,receipt.n],[raw.y.hash,raw.link,0,raw.y.actions])
      const page={...raw,spec,j,chain,foe:one.data.result.lordHP[1-seat],
        changes:one.orders[seat].filter(t=>t.stage==='volley').map(t=>[t.round,t.step])}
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
