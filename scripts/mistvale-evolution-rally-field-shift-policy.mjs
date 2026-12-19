// At a between-command checkpoint consider replenishing an exhausted
// approach. All combat geometry, available orders and supplies are read
// again from this observer's public state. No stored instruction is used.
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {restore} from './mistvale-evolution-rally-field-origin.mjs'
const ready=u=>u&&u.hp>0&&!u.acted&&!u.guard&&!u.transport&&!u.z
const same=(a,b)=>a.x===b.x&&a.y===b.y&&(a.z??0)===(b.z??0)
const xy=p=>({x:p.x,y:p.y,z:p.z??0})
export function forecast(M,s,u,foes){
  const r=M.stats(u)
  if(!ready(u)||u.mp>=r.mp)return []
  const near=foes.filter(t=>M.distance(u,t)<=r.mp+r.reach)
  if(!near.length)return []
  const units=s.units.map(t=>t===u?{...t,mp:r.mp}:t)
  const board={}
  for(const k of Object.keys(s))if(k!=='rng'&&k!=='seed')board[k]=k==='units'?units:s[k]
  // landings() clones config so forecasts cannot borrow the live FFA
  // route overlay. Both current and refilled paths must already be known.
  const cells=landings(M,board,u.id).filter(p=>!p.z)
  const best=[]
  for(const t of near){
    if(cells.some(p=>p.cost<=u.mp&&M.inReach(s,{...u,...xy(p)},t,r.reach)))continue
    let hit,short
    for(const p of cells){
      if(p.special||p.cost<=u.mp||M.distance(p,t)>r.reach)continue
      const projected=place(board,u.id,p)
      for(const [attack,w] of r.attacks.entries()){
        if(M.distance(p,t)>w.reach)continue
        const f=M.preview(projected,u.id,t.id,attack)
        if(!f)continue
        const from=projected.units.find(z=>z.id===u.id)
        const odds=M.exchangeOdds(from,t,f)
        const value=odds.dealt-.55*odds.taken+22*odds.kill-15*odds.loss+
          (t.type==='leader'?6:0)+(t.hero?2:0)
        if(!Number.isFinite(value)||value<=3)continue
        const candidate={id:u.id,target:t.id,attack,mp:u.mp,max:r.mp,cost:p.cost,
          point:xy(p),value,kill:odds.kill,loss:odds.loss,out:odds.dealt,counter:odds.taken}
        if(!hit||value>hit.value)hit=candidate
        if(p.cost-u.mp<=3&&(!short||value>short.value))short=candidate
      }
    }
    if(hit)best.push(hit)
    if(short&&short!==hit)best.push(short)
  }
  return best.sort((a,b)=>b.value-a.value)
}
export function menu(M,s,readyUnits,candidates){
  const pool=s.commands?.[0],shop=M.v11Orders,offers=[]
  function option(action,beneficiaries,penalty,craft){
    if(!action||!beneficiaries.length)return
    const selected=[]
    for(const z of beneficiaries.toSorted((a,b)=>b.value-a.value)){
      if(selected.some(t=>z.id===t.id||z.target===t.target||same(z.point,t.point)))continue
      selected.push(z)
      if(selected.length===3)break
    }
    if(!selected.length)return
    const utility=selected.reduce((n,t)=>n+t.value,0)-penalty
    if(utility>0)offers.push({action,craft:craft??null,selected,utility})
  }
  if(pool&&!pool.used&&pool.points>=M.commandTypes.march.cost){
    for(const u of readyUnits){
      const group=M.recipients(s,u.id,'march').map(t=>t.id)
      option({kind:'order',order:'march',id:u.id},candidates.filter(z=>
        group.includes(z.id)&&z.cost-z.mp<=3),2)
    }
  }
  for(const item of ['tailwind','elixir']){
    const stock=s.bag[item]??0
    const craft=stock?null:shop.craft(s,item)
    if(!stock&&craft?.op!=='craft')continue
    const cost=(item==='tailwind'?6:2)+(craft?3:0)
    for(const u of readyUnits){
      const possible=candidates.filter(t=>t.id===u.id)
      if(!possible.length||stock&&!M.usable(s,u,item))continue
      option(shop.item(u,item),item==='tailwind'?candidates:possible,cost,craft)
      if(item==='tailwind')break
    }
  }
  return offers.sort((a,b)=>b.utility-a.utility)[0]
}
export function probe(M,v){
  const s=M.v4Visible(v)
  const foes=s.units.filter(t=>t.side>0&&readyTarget(M,s,t))
  if(!foes.length)return
  const readyUnits=s.units.filter(u=>!u.side&&ready(u)&&u.type!=='leader'&&u.mp<M.stats(u).mp)
  if(!readyUnits.length)return
  if(!s.bag.tailwind&&!s.bag.elixir&&(s.commands[0].used||s.commands[0].points<2)&&
      !['tailwind','elixir'].some(item=>M.v11Orders.craft(s,item)?.op==='craft'))return
  const candidates=readyUnits.flatMap(u=>forecast(M,s,u,foes))
  if(candidates.length)return menu(M,s,readyUnits,candidates)
}
function readyTarget(M,s,t){
  return !t.guard&&t.hp>0&&!t.transport&&!t.z&&(!s.fog||M.explored(s,t))
}

export function shift(M,ctx,model,task,log){
  const original=restore(M,ctx,task.script,model)
  return live=>{
    const round=live.round
    if(round!==task.start)return original(live)
    const base=original(live)
    let n=0,choice,driver,staged=0,i=0,shot
    const feed=(action,stage,detail={})=>{
      const e={action,round,stage,...detail}
      ctx.notify(e)
      log.push(e)
      return action
    }
    return {next(v=live){
      if(n++<task.before)return base.next(v)
      if(driver)return driver.next(v)
      if(!choice){
        choice=probe(M,v)
        if(!choice)throw Error('Lost public opportunity')
        if(choice.craft)return feed(choice.craft,'shift-craft')
      }
      const s=M.v4Visible(v)
      if(!staged++){
        const a=choice.action
        if(a.kind==='use'&&!M.usable(s,s.units.find(u=>u.id===a.id),a.item))throw Error('Unavailable refill')
        return feed(a,'shift-refill',{utility:choice.utility,targets:choice.selected})
      }
      if(shot){
        const t=shot;shot=undefined
        if(M.preview(s,t.id,t.target,t.attack))return feed({kind:'attack',id:t.id,target:t.target,
          attack:t.attack},'shift-hit')
      }
      while(i<choice.selected.length){
        const t=choice.selected[i++]
        const u=s.units.find(troop=>troop.id===t.id)
        if(!ready(u)||!s.units.some(z=>z.id===t.target&&z.hp>0))continue
        const p=M.moves(v,u.id,true).find(z=>same(z,t.point)&&z.cost<=u.mp)
        if(!p||p.cost<=t.mp)continue
        shot=t
        return feed({kind:'move',id:u.id,...xy(p)},'shift-move',{old:t.mp,mp:u.mp,cost:p.cost})
      }
      driver=ctx.fallback(v)
      return driver.next(v)
    }}
  }
}
