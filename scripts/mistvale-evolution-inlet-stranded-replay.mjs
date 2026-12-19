// Retrospective audit only. Exact material totals and enemy actions never
// become policy inputs. Public snapshots are captured on the moving seat.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {M} from './mistvale-v136-forks.mjs'

function material(s,n){
  const teams=Array.from({length:n},()=>({n:0,hp:0}))
  for(const t of s.units)if(t.hp>0){
    const row=teams[t.side]
    row.n++
    row.hp+=t.hp
  }
  const [own,...others]=teams
  return {own:own.n,hp:own.hp,strongest:Math.max(...others.map(t=>t.n)),
    strongestHP:Math.max(...others.map(t=>t.hp)),others:others.filter(t=>t.n>0).length}
}
const front=u=>['armor','line'].includes(M.formation(u))
const lite=u=>({id:u.id,type:u.type,x:u.x,y:u.y,hp:u.hp})
function publicState(g,k,offset){
  const v=g.view(),d=M.distance,home=v.units.find(t=>!t.side&&t.type==='leader')
  const opp=v.units.filter(t=>t.side&&t.hp>0&&(!v.fog||M.explored(v,t)))
  const own=v.units.filter(t=>t.hp>0&&!t.side),threat=home?opp.filter(t=>{
    const stat=M.stats(t)
    return d(t,home)<=stat.mp+stat.reach
  }):[]
  const nearest=home&&opp.length?Math.min(...opp.map(t=>d(t,home))):null
  const adj=home?own.filter(t=>t!==home&&d(t,home)===1):[]
  const nearby=home?own.filter(t=>t!==home&&d(t,home)<=3&&front(t)):[]
  return {r:v.round,offset,visible:opp.length,targets:opp.filter(t=>t.type==='leader').map(lite),
    lord:home?lite(home):null,nearest,close:threat.map(lite),adj:adj.length,guards:adj.filter(front).map(t=>t.id),
    mobile:nearby.filter(t=>t.mp&&!t.acted).map(t=>t.id),gold:v.gold[0],points:v.commands?.[0]?.points,
    stock:{...v.bag},actual:material(g.s,v.gold.length)}
}
export function audit(map,seat,data){
  const g=open(map.config),n=map.players
  const leaders=new Map(g.s.units.filter(t=>t.type==='leader').map(t=>[t.id,t.side]))
  const lord=[...leaders].find(([,k])=>k===seat)[0]
  const frames=[],hits=[],shots=[],losses=[],kills=[]
  let frame,turn=null,wasOrphan,dead=null
  try{
    g.s.rng=g.s.rng>>>0
    assert.equal(g.s.rng,data.combat)
    for(const [offset,[k,r,a]]of data.trace.entries()){
      const s=g.s
      assert.ok(g.side===k&&s.round===r&&s.phase==='playing')
      const key=k+'/'+r
      if(turn!==key){
        turn=key
        wasOrphan=!s.units.some(t=>!t.side&&t.type==='leader')
        if(wasOrphan)g.remnantTurns[k]++
        if(k===seat){
          frame=publicState(g,k,offset)
          frames.push(frame)
        }
      }
      const who=id=>s.units.find(t=>t.id===id)
      const attack=a.kind==='attack',myShot=attack&&k===seat&&leaders.has(a.target),theirShot=attack&&k!==seat&&a.target===lord
      let event,unit,target
      if(myShot||theirShot){
        unit=who(a.id);target=who(a.target)
        const w=M.stats(unit).attacks[a.attack],distance=M.distance(unit,target)
        const physical=distance>=2&&!w.magic
        event={offset,k,r,u:lite(unit),v:lite(target),distance,kind:w.magic?'magic':physical?'physical':'melee',
          protects:physical?s.units.filter(t=>M.canScreen(unit,target,t)).map(t=>t.id):[],orders:{...s.commands[0]},
          boost:unit.order??null,actorGear:unit.gear??null}
        if(myShot){
          event.stock={...s.bag}
          event.gold=s.gold[0]
          event.chargeGroup=M.recipients(s,unit.id,'charge').filter(t=>!t.acted).map(t=>t.id)
        }
      }
      if(k===seat){
        if(a.kind==='order')(frame.orders??=[]).push(a.order)
        if(a.kind==='use')(frame.used??=[]).push(a.item)
        if(a.kind==='attack')frame.attacks=(frame.attacks??0)+1
        if(a.kind==='end')frame.end=publicState(g,k,offset)
      }
      const pre=dead?null:who(lord)
      const before=pre?.hp
      const previously=s.units.filter(t=>t.type==='leader').map(t=>t.id)
      assert.ok(g.act(a))
      if(event){
        event.left=target.hp
        event.back=unit.hp
        if(myShot)shots.push(event)
        else hits.push(event)
      }
      if(!wasOrphan&&k===g.side&&s.phase==='playing'&&a.kind!=='end'&&!s.units.some(t=>!t.side&&t.type==='leader')){
        wasOrphan=true;g.remnantTurns[k]++
      }
      if(pre&&before>pre.hp)losses.push({r,offset,k,kind:a.kind,id:a.id,before,left:pre.hp})
      if(pre&&!who(lord))dead={r,k,offset,a,before}
      if(k===seat)for(const id of previously)if(id!==lord&&!who(id))kills.push({r,id,offset,kind:a.kind})
    }
    assert.deepEqual(g.result(),data.result)
    const out=data.result.outAt[seat]
    if(map.config.victory==='leaders')assert.equal(out,dead?.r??null)
    return {out,frames,hits,shots,losses,kills,dead}
  }finally{g.dispose()}
}
