// Recover actual movement points and stock before and after the critical
// actions. Replay recorded moves only. No new controller decisions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {get,digest,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
const eq=assert.deepEqual
const seat=1
function load(map,source,n){
  const dir=join(home,'../inlet-ferry-raid',source)
  const s=get(dir,'summary'),plan=get(dir,'plan')
  eq([plan.split,digest(plan)],['search',s.key])
  const rows=Array.from({length:s.n},(_,k)=>get(dir,'case-'+(k+1)))
  eq(digest(rows),s.hash)
  const row=rows[n-1]
  eq([row.i,row.seat,row.key],[map.i,seat,s.key])
  const {one,link}=verified(join(dir,String(map.i)),s.key,map,seat,row.arm)
  verifyTrace(one.data)
  eq([row.link,row.y],[link,terminal(one.data,seat)])
  return {row,data:one.data}
}

function publicState(M,mask,v,target){
  v.config.seed=0
  return mask.wrap(live=>({next(){
    const s=M.v4Visible(live)
    const known=u=>!s.fog||M.explored(s,u)
    const t=s.units.find(u=>u.side&&u.id===target&&known(u))
    const army=s.units.filter(u=>!u.side&&!u.z&&known(u)).map(u=>{
      const {mp,reach}=M.stats(u)
      const gap=t?M.distance(t,u)-reach:null
      return {id:u.id,type:u.type,x:u.x,y:u.y,mp:u.mp,max:mp,acted:!!u.acted,hp:u.hp,
        reach,gap,short:gap===null?null:Math.max(0,gap-u.mp)}
    })
    return {round:s.round,stock:s.bag.tailwind??0,stockpile:M.ecoStock(s),
      target:t?{id:t.id,x:t.x,y:t.y,hp:t.hp}:null,army}
  }}))(v).next(v)
}

function measure(M,mask,map,item,cut){
  const {row,data}=item
  const g=open(map.config),history=[],shots=[]
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    const target=g.s.units.find(u=>u.side!==seat&&u.type==='leader').id
    const cycle=row.winds.at(0)
    let spent=0
    const last=data.trace.findLastIndex(([k,r])=>k===seat&&r===cycle)
    for(const [offset,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      const refill=a.kind==='use'&&a.item==='tailwind'
      const craft=a.kind==='economy'&&a.op==='craft'&&a.type==='tailwind'
      const shot=a.kind==='attack'&&a.target===target
      const include=k===seat&&r>=7&&offset<=last&&(offset===cut||refill||shot||craft||offset===last)
      const before=include?publicState(M,mask,g.view(),target):null
      assert.ok(g.act(a))
      if(include){
        const after=g.s.phase==='playing'&&g.side===seat?publicState(M,mask,g.view(),target):null
        if(refill){
          spent++
          eq(before.stock-1,after.stock)
          for(const u of before.army){
            const v=after.army.find(t=>t.id===u.id)
            eq([v.mp,v.acted],[u.acted?u.mp:u.max,u.acted])
          }
        }
        if(craft)eq(after.stock,before.stock+1)
        const snapshot={offset,round:r,action:a,spent,before,after}
        history.push(snapshot)
        if(shot){
          const hp=after?.target?.hp??(g.s.units.some(u=>u.id===target)?null:0)
          shots.push({id:a.id,offset,spent,hp:before.target.hp,remaining:hp})
        }
      }
    }
    eq(g.result(),data.result)
    const charges=history.filter(t=>t.action.item==='tailwind')
    const lastUse=charges.at(-1)
    const attackers=shots.filter(t=>t.spent===charges.length).map(t=>{
      const u=lastUse.before.army.find(u=>u.id===t.id)
      return {id:t.id,type:u.type,gap:u.gap,before:u.mp,after:lastUse.after.army.find(u=>u.id===t.id).mp}
    })
    return {link:row.link,y:row.y,arm:row.arm,charges:charges.length,shots,attackers,history}
  }finally{g.dispose()}
}
export function evidence(){
  const {map,link,base}=context(7254,seat)
  const a=load(map,'e26cbb2e6bb66a867e8da1183aba2afc97d9cc5a7045b58419818e90feab70be',2)
  const b=load(map,'4d50e9c02a19c26ec70f2edbed38ae0ab3975fc6b5e9465c29b0aaaeb3ddaeee',6)
  eq([a.row.parent,b.row.parent,base.combat],[link,link,a.data.combat])
  eq(b.data.combat,a.data.combat)
  const cut=a.data.trace.findIndex(([k,r,t])=>k===seat&&t.kind==='use'&&t.item==='tailwind')
  eq(a.data.trace.slice(0,cut),b.data.trace.slice(0,cut))
  eq(b.data.trace[cut],[seat,7,{kind:'end'}])
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const early=measure(M,mask,map,a,cut),wait=measure(M,mask,map,b,cut)
    const first=early.history.find(t=>t.offset===cut)
    eq(first.before,wait.history.find(t=>t.offset===cut).before)
    const last=wait.history.findLast(t=>t.action.item==='tailwind')
    assert.equal(wait.attackers.length,2)
    for(const u of wait.attackers)assert.ok(u.gap>u.before&&u.gap<=u.after)
    const unable=last.before.army.every(u=>u.acted||u.gap>u.mp)
    return {i:7254,seat,cut,prefix:digest(a.data.trace.slice(0,cut)),unable,early,wait}
  }finally{mask.close();undo()}
}
