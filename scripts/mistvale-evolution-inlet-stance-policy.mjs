// Before executing a public attack, compare legal firing positions. Never
// change the weapon or target, sample combat rolls, or explore via act().
import {landings,place} from './mistvale-evolution-contact-field.mjs'
import {publicField} from './mistvale-evolution-detach-lanes.mjs'

const clip=(n,l=-2,h=2)=>Math.max(l,Math.min(h,n))
const fix=n=>+n.toFixed(5)
const active=u=>!u.z&&!u.transport&&!u.guard&&u.hp>0
const front=(M,u)=>['line','armor'].includes(M.formation(u))
export function offers(M,v,a){
  if(a?.kind!=='attack'||v.phase!=='playing'||v.side!==0)return
  const s=M.v4Visible(v),u=s.units.find(t=>t.id===a.id),e=s.units.find(t=>t.id===a.target)
  if(!u||u.acted||u.side||!active(u)||!u.mp||!e?.side||!active(e))return
  const d=M.distance,r=M.stats(u),rank=M.stats(e)
  const weapon=a.attack??r.attacks.findIndex(w=>w.reach>=d(u,e)),w=r.attacks[weapon]
  if(!w||w.reach<d(u,e))return
  const field=publicField(M,s)
  if(!field.safe(e)||!field.safe(u)||!M.sight(s,u,e,field.tiles))return
  const cells=landings(M,s,u.id,{root:true}).filter(p=>!p.z&&!p.special&&field.safe(p)&&
    d(p,e)<=w.reach&&M.sight(s,p,e,field.tiles))
  if(!cells[0]?.hold||cells.length<2)return
  const friends=[],foes=[]
  for(const t of s.units){
    if(t.id===u.id||!active(t)||!field.safe(t))continue
    const stats=M.stats(t)
    if(t.side)foes.push({t,reach:stats.reach,mobility:stats.mp})
    else friends.push({t,heal:stats.heal||0,shield:front(M,t)})
  }
  const screen=front(M,u),lord=+(e.type==='leader'),chief=+(u.type==='leader')
  // Weight stationary lines of fire more heavily than a potential move.
  // A mobile foe need not move toward us, especially with 3 or 4 armies.
  function evaluate(p){
    const z=p.hold?s:place(s,u.id,p),t=z.units.find(b=>b.id===u.id)
    const preview=M.preview(z,u.id,e.id,weapon)
    if(!preview)return
    const odds=M.exchangeOdds(t,e,preview)
    let incoming=0,blocked=0,covered=0,close=0,heal=0
    const adjacent=friends.filter(b=>d(t,b.t)===1)
    for(const b of adjacent)heal=Math.max(heal,b.heal)
    for(const f of foes){
      const gap=d(f.t,t)
      if(gap>f.reach+f.mobility+1)continue
      const alive=f.t.id===e.id?1-odds.kill:1
      if(gap<=f.reach&&M.sight(s,f.t,t,field.tiles)){
        const shield=adjacent.some(b=>b.shield&&M.canScreen(f.t,t,b.t))
        incoming+=alive*(shield?.72:1)
        if(shield)blocked+=alive
      }else if(gap<=f.reach+f.mobility)close+=alive
      if(screen&&f.reach>1)for(const b of adjacent){
        if(!M.canScreen(f.t,b.t,t)||d(f.t,b.t)>f.reach||!M.sight(s,f.t,b.t,field.tiles))continue
        if(!friends.some(q=>q!==b&&q.shield&&M.canScreen(f.t,b.t,q.t)))
          covered+=alive*(b.t.type==='leader'?2:1)
      }
    }
    return {x:p.x,y:p.y,cost:p.cost,distance:d(t,e),defense:M.terrainInfo(z,t.x,t.y,t,0,r).defense,
      counter:+!!preview.defender,first:+!!preview.first,incoming,close,blocked,covered,heal,
      ...odds}
  }
  const before=evaluate(cells[0])
  if(!before)return
  const options=[]
  for(const p of cells.slice(1)){
    const after=evaluate(p)
    if(!after)continue
    const metric=rate(before,after,lord,chief)
    if(!metric)continue
    options.push({action:{kind:'move',id:u.id,x:p.x,y:p.y,z:0},after,...metric})
  }
  if(!options.length)return
  const orders=[]
  for(const style of ['strike','screen']){
    const best=options.reduce((x,y)=>x[style]>=y[style]?x:y)
    if(best[style]<4||orders.some(t=>t.action===best.action))continue
    const {after}=best
    const context=[1,+(v.config.sides===2),+(v.config.sides===4),+(v.config.victory==='leaders'),
      v.round/30,lord,chief,+screen,+(r.reach>1),+(rank.reach>1),+!!u.hero,u.hp/r.hp,e.hp/rank.hp,
      before.kill,before.loss,before.incoming/3,before.counter,after.cost/5,
      best.trade/12,best.safety/12,after.kill-before.kill,before.loss-after.loss,
      (after.defense-before.defense)/30,before.incoming-after.incoming,
      after.covered-before.covered,(after.heal-before.heal)/10,after.distance-before.distance]
    if(!context.every(Number.isFinite))throw Error('Invalid stance input')
    orders.push({...best,style,v:context.map(x=>fix(clip(x)))})
  }
  if(orders.length)return {prior:a,shot:{...a,attack:weapon},round:v.round,before,orders}
}

export function rate(b,y,lord,chief){
  const gain=y.kill-b.kill,loss=y.loss-b.loss
  if(loss>.015||gain<-.02||y.revive>b.revive+.04)return null
  const trade=y.dealt-b.dealt+(18+lord*28)*gain+7*(y.enemyRevive-b.enemyRevive)
    -(1+.6*chief)*(y.taken-b.taken)-(22+38*chief)*loss-9*(y.revive-b.revive)
  const safety=.16*(y.defense-b.defense)+3.6*(b.incoming-y.incoming)+.8*(b.close-y.close)
    +.4*(y.heal-b.heal)+2*(y.covered-b.covered)+.8*(y.blocked-b.blocked)
  if(!Number.isFinite(trade+safety))throw Error('Bad exchange estimate')
  if(trade<-.25||safety< -Math.max(1,trade*.5))return null
  const cost=.14*y.cost
  return {trade:fix(trade),safety:fix(safety),strike:fix(trade+.32*safety-cost),screen:fix(.75*trade+safety-cost)}
}

// A plan chooses one relocation or up to four consecutive opportunities.
// Follow-up positions are never taken from an archived continuation.
export const width=34
export function choices(e){
  return e.orders.flatMap((t,index)=>[4,1].map(limit=>{
    const k=+(limit>1)
    const v=t.v.concat([k,k*t.v[1],k*t.v[3],k*t.v[8],k*t.v[18],k*t.v[19],k*t.v[23]])
    if(v.length!==width)throw Error('Wrong stance dimensions')
    return {index,limit,v,prior:fix(.014+.003*Math.min(15,Math.max(t.strike,t.screen))+.005*k)}
  }))
}
export function dot(v,w){
  if(w?.length!==v.length)throw Error('Bad stance weights')
  const n=v.reduce((a,t,j)=>a+t*w[j],0)
  if(!Number.isFinite(n))throw Error('Non-finite stance score')
  return n
}
export function select(model,e){
  let best
  for(const c of choices(e)){
    const [gain,loss,better,worse]=model.heads?.map(w=>clip(dot(c.v,w),0,1))??[0,0,0,0]
    const learned=gain-model.penalty*loss+.12*(better-worse)
    const score=fix((1-model.mix)*c.prior+model.mix*learned)
    if(score>=model.margin&&(!best||score>best.score))best={...c,score}
  }
  return best
}

export function driver(build,model,override){
  return (M,ctx,base,record)=>{
    let count=0,limit=4,position=0
    const queued=[]
    const start=build(M,{...ctx,notify:e=>queued.push(e)},base,record)
    return initial=>{
      let turn=start(initial),shot
      return {next(v=initial){
        if(shot){
          const a=shot
          shot=null
          if(M.preview(M.v4Visible(v),a.id,a.target,a.attack)){
            ctx.notify({stage:'stance-fire',round:v.round,action:a})
            return a
          }
        }
        turn??=base(v)
        const a=turn.next(v)
        if(count<limit&&a?.kind==='attack'){
          const e=offers(M,v,a)
          if(e){
            const j=position++
            let chosen
            if(count)chosen={index:0}
            else if(!override)chosen=select(model,e)
            else if(override.position===j)chosen=override
            if(chosen){
              if(!count)limit=chosen.limit
              const t=e.orders[chosen.index]
              if(!t||![1,4].includes(limit))throw Error('Unmatched firing position')
              count++
              queued.length=0
              ctx.notify({stage:'stance',round:v.round,action:t.action,prior:a,shot:e.shot,
                style:t.style,index:chosen.index,position:j,trade:t.trade,safety:t.safety})
              turn=null
              shot=e.shot
              return t.action
            }
          }
        }
        for(const log of queued)ctx.notify(log)
        queued.length=0
        return a
      }}
    }
  }
}
export const player=(build,model)=>driver(build,model)
