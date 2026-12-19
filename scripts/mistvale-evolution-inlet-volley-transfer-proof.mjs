// Replay the common recorded history through the split turn. Rerun the
// tactic only, with a null fallback. Never simulate an unrecorded action.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {controller,arms} from './mistvale-evolution-inlet-volley-policy.mjs'
import {digest,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {archive,source} from './mistvale-evolution-inlet-volley-transfer-archive.mjs'

export const root=join(home,'../inlet-volley-transfer')
export const revision=digest([source,...['volley-transfer-archive','volley-transfer-proof','volley-policy','sight','closure-assault']
  .map(k=>digest(readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8')))])

function run(M,mask,mode,one,seat){
  const events=[],orders=[]
  const start=mask.wrap(controller(mode)(M,{notify:e=>orders.push(e)},()=>({next:()=>null}),e=>events.push(e)))
  let turn
  return (v,offset)=>{
    turn??=start(v)
    const a=turn.next(v)
    const order=one.orders[seat].find(t=>t.offset===offset)
    const logged=one.observations.find(t=>t.offset===offset)
    if(order){
      const e=orders.shift()
      assert.deepEqual({...e,offset,stage:'command/'+e.stage},order)
      assert.deepEqual(a,order.action)
    }else assert.equal(a,null)
    if(logged)assert.deepEqual(events.shift(),logged.value)
    assert.equal(orders.length+events.length,0)
  }
}
function measure(M,g,seat,one,offset){
  const [k,r,a]=one.data.trace[offset]
  assert.deepEqual([g.side,g.s.round,k],[k,r,seat])
  const v=g.view(),find=(s,id)=>s.units.find(t=>t.id===id)
  const u=find(v,a.id),t=find(v,a.target)
  const order=one.orders[seat].find(e=>e.offset===offset)
  const result={action:a,why:order?.why??'fallback'}
  if(order?.why==='redirect'||order?.why==='finish'){
    const prior=one.observations.find(e=>e.offset===offset-1).value
    assert.equal(prior.why,'opening')
    result.first={action:prior.action,hp:prior.hp,left:find(v,prior.target)?.hp??0,
      odds:prior.firstKill,partner:prior.partner}
  }
  if(a.kind!=='attack')return result
  const lord=v.units.find(x=>!x.side&&x.type==='leader')
  const risk=x=>M.distance(t,x)<=M.stats(t).mp+M.stats(t).reach
  const medic=v.units.some(x=>!x.side&&x.type!=='leader'&&M.stats(x).heal>0&&risk(x))
  const threatens=risk(lord)
  assert.ok(u&&!u.side&&t&&t.side&&(!v.fog||M.explored(v,t)))
  const {type:unit,hp}=u,{type:target,hp:before}=t
  assert.ok(g.act(a))
  const after=find(g.s,t.id)?.hp??0,own=find(g.s,u.id)?.hp??0
  return {...result,unit,hp,own,target,before,after,threatens,medic}
}
function replay(M,mask,map,t,games){
  const {seat}=t,d=t.differences['relay/screen']
  if(!d)return null
  const {offset,round}=d,g=open(map.config),trace=games.relay.data.trace
  const drivers=arms.map(a=>run(M,mask,a,games[a],seat))
  let calls=0
  try{
    assert.deepEqual([g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],
      [games.relay.data.combat,map.terrain])
    for(let j=0;j<=offset;j++){
      const [k,r,a]=trace[j]
      assert.deepEqual([g.side,g.s.round],[k,r])
      if(k===seat&&r===round){
        for(const driver of drivers){
          const v=g.view()
          v.config.seed=0
          driver(v,j)
          calls++
        }
      }
      if(j<offset)assert.ok(g.act(a))
    }
    const saved=g.snapshot(),out={calls,prefix:digest(trace.slice(0,offset))}
    for(const arm of arms){
      g.restore(saved)
      out[arm]=measure(M,g,seat,games[arm],offset)
    }
    return out
  }finally{g.dispose()}
}
export function inspect(){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    return archive((map,t,games)=>{
      t.split=replay(M,mask,map,t,games)
    })
  }finally{mask.close();undo()}
}
if(import.meta.main){
  const rows=inspect(),hash=digest(rows),dir=join(root,revision)
  const verify=process.argv.includes('--verify')
  save(dir,'rows',rows,verify)
  save(dir,'proof',{revision,source,hash,split:'search',seats:rows.length},verify)
  console.log(dir,hash)
}
