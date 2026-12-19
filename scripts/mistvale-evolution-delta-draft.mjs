// Separate from the six delta programs. Reopen the older Bay game at an
// actual, shared round. Pay for a hero, a complementary recruit, or extra
// refills, then resume the original controller on the updated public board.
export const plans={surge:{start:3,role:'fast'},cross:{start:4,role:'ranged'},
  grove:{start:4,role:'defend'},watch:{start:5,role:'support'}}
export const modes=['hero','recruit','refill']
export function roleScore(P,s,type,role){
  const u=P.twilightUnit(s,{type,branch:0,side:0}),r=P.stats(u)
  const shield=+['line','armor'].includes(P.formation(u))
  const damage=Math.max(0,...r.attacks.map(w=>w.damage*w.strikes))
  const support=r.heal??0
  const fly=+!!r.mobility?.fly
  const effect=role==='fast'?4*r.mp+10*fly+6*r.reach:
    role==='ranged'?15*r.reach+4*r.mp:
    role==='defend'?22*shield+.7*r.hp:6*support+.25*r.hp+5*r.reach
  return {value:effect+damage+.1*r.hp,shield,cost:r.cost}
}
export function choose(P,v,q,mode){
  const s=P.v4Visible(v),chief=s.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
  if(!chief||s.phase!=='playing'||!s.eco)return
  const {pay,build,craft}=P.v11Orders
  if(mode==='refill')return craft(s,'elixir',15)||build(s,'sanctum',1,1,15)
  const cells=P.recruitCells(v).filter(p=>!s.fog||P.explored(s,p))
  if(!cells.length)return
  if(mode==='hero'){
    if(!P.economy.has(s,0,'hall'))return build(s,'hall',1,1,15)
    // Ignore random rolled traits. Use only visible type, price and cell.
    const offers=P.heroOffers({...s,seed:0}).filter(t=>!t.hired&&t.cell&&
      cells.some(p=>P.distance(p,t.cell)===0))
    const ranked=offers.map(t=>({t,...roleScore(P,s,t.type,q.role)}))
      .sort((a,b)=>b.value-a.value)
    for(const {t} of ranked){
      const a=pay(s,{kind:'hireHero',hero:t.id},t.cost,10)
      if(a&&(a.kind!=='hireHero'||!t.reason))return a
    }
    return
  }
  const foes=s.units.filter(t=>t.side&&t.hp>0&&(!s.fog||P.explored(s,t)))
  const team=s.units.filter(t=>!t.side&&t.hp>0)
  let best
  for(const type of P.recruitTypes(s)){
    const {value,cost,shield}=roleScore(P,s,type,q.role)
    for(const p of cells){
      const unit={...p,side:0,type,hp:1}
      const guard=shield?foes.filter(t=>P.canScreen(t,chief,unit)).length:0
      const score=value-.5*cost+guard*4-6*team.filter(t=>t.type===type).length
      if(best&&best.score>=score)continue
      const action=pay(s,{kind:'recruit',type,...p},{gold:cost},10)
      if(action)best={action,score}
    }
  }
  return best?.action
}
export function draft(M,ctx,base,record,q,mode){
  let paid=0
  return live=>{
    if(live.round<q.start||live.round>q.start+1||paid>=(mode==='refill'?3:1))return base(live)
    let driver,n=0
    return {next(v=live){
      if(!driver&&n++<20&&paid<(mode==='refill'?3:1)){
        const a=choose(M,v,q,mode)
        if(a){
          if(a.kind==='recruit'||a.kind==='hireHero'||a.op==='craft')paid++
          ctx.notify({stage:'draft',mode,round:v.round,action:a})
          return a
        }
      }
      driver??=base(v)
      return driver.next(v)
    }}
  }
}
