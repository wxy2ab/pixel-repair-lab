// Only the old failure supplies the start round. The adaptive assignments
// below see friendly orders and the current public board, never a stored
// destination, foe, inventory, combat stream, future order, or map id.
import {landings} from './mistvale-evolution-contact-field.mjs'

const pos=p=>({x:p.x,y:p.y,z:p.z??0})
const soldier=u=>!u.side&&!u.guard&&!u.transport&&u.hp>0&&!u.z
const front=(M,u)=>['line','armor'].includes(M.formation(u))
const ground=(M,s)=>(M.mapOf(s).layers?.[0]??M.mapOf(s)).tiles
const known=(M,s,p)=>!s.fog||M.explored(s,p)
const button=(u,p)=>({kind:'move',id:u.id,...pos(p)})
const legal=(M,s,u)=>landings(M,s,u.id,{root:true}).filter(t=>!t.z&&
  (!t.path.length||!M.defensePreview?.(s,u,t)?.failed)&&ground(M,s)[t.y][t.x]!=='w')
const sq=(x,y)=>({x,y,z:0})

export function destination(M,s,lord,kind){
  const tiles=ground(M,s),w=tiles[0].length,h=tiles.length
  const corner=sq(lord.x<w/2?0:w-1,lord.y<h/2?0:h-1)
  const d=p=>M.distance(p,lord)
  if(kind==='stay')return pos(lord)
  if(kind==='corner')return corner
  const spaces=[]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=sq(x,y)
    if(!known(M,s,p)||['w','m'].includes(tiles[y][x]))continue
    const edge=Math.min(w-1-x,h-1-y,x,y)
    const tile=tiles[y][x]
    const value=kind==='keep'?100*(tile==='k')-d(p):
      kind==='edge'?-edge*25-2*d(p)-M.distance(p,corner)+2*(tile==='c'):
      kind==='wall'?80*(tile==='c')+40*(tile==='k')-M.distance(p,corner)*3-d(p):
      -d(p)-6*edge+15*(tile==='f'||tile==='h')+10*(tile==='c'||tile==='k')
    spaces.push({p,value})
  }
  return spaces.sort((a,b)=>b.value-a.value)[0]?.p??pos(lord)
}
export function field(M,s,lord){
  const tiles=ground(M,s),cells=[]
  for(let y=lord.y-3;y<=lord.y+3;y++)for(let x=lord.x-3;x<=lord.x+3;x++){
    const p=sq(x,y),d=M.distance(p,lord)
    if(d>=1&&d<=3&&tiles[y]?.[x]&&known(M,s,p)&&tiles[y][x]!=='m')cells.push({...p,d})
  }
  return cells
}
export function formation(M,s,lord){
  const own=s.units.filter(u=>soldier(u)&&u.id!==lord.id)
  const d=M.distance,near=own.filter(u=>d(lord,u)===1),guards=near.filter(u=>front(M,u))
  const slots=field(M,s,lord).filter(p=>!own.some(t=>d(t,p)===0))
  const open=slots.filter(p=>p.d===1)
  const shots=slots.filter(p=>p.d>1)
  return {adjacent:near.map(t=>t.id),guards:guards.map(t=>t.id),
    heal:near.filter(u=>M.stats(u).heal>0).map(t=>t.id),
    gaps:open.length,shots:shots.length,uncovered:shots.filter(p=>!guards.some(u=>M.canScreen(p,lord,u))).length}
}
function chooseLord(M,s,lord,goal){
  const d=M.distance,tiles=ground(M,s)
  const score=p=>-25*d(p,goal)-.3*p.cost+1.5*(tiles[p.y][p.x]==='c')+3*(tiles[p.y][p.x]==='k')
  const p=legal(M,s,lord).sort((a,b)=>score(b)-score(a))[0]
  if(p&&!p.hold)return button(lord,p)
}
// A front unit may block many directions at once. Other units preferentially
// occupy firing cells the screen does not cover. Always recompute after a move.
export function escort(M,s,lord,u,spec){
  const d=M.distance,tiles=ground(M,s),isFront=front(M,u),heals=M.stats(u).heal>0
  const others=s.units.filter(a=>soldier(a)&&a.id!==u.id&&a.id!==lord.id)
  const guards=others.filter(a=>d(lord,a)===1&&front(M,a))
  const rays=field(M,s,lord).filter(p=>p.d>1&&!others.some(a=>d(a,p)===0)&&
    !guards.some(a=>M.canScreen(p,lord,a)))
  const score=p=>{
    const gap=d(p,lord),here={...u,...pos(p)}
    const blocks=gap===1&&isFront?rays.filter(r=>M.canScreen(r,lord,here)).length:0
    const shield=gap>1&&guards.some(a=>M.canScreen(p,lord,a))
    const occupied=gap===1?spec.close:gap===2?7:gap===3?3:0
    const aid=gap===1&&heals?spec.heal:0,uncovered=gap<=3&&gap>1&&!shield?spec.block:0
    const axis=(p.x-lord.x)*spec.dx+(p.y-lord.y)*spec.dy
    const terrain=tiles[p.y][p.x]
    const defense=['c','k','h','f','v'].includes(terrain)?2:0
    return -6*gap+occupied+blocks*spec.screen+aid+uncovered+.75*axis+defense-.16*p.cost
  }
  const cells=legal(M,s,u).map(p=>({p,value:score(p)}))
  const best=cells.sort((a,b)=>b.value-a.value)[0]
  if(best&&!best.p.hold)return button(u,best.p)
}
function order(M,units,lord,spec){
  const weight=u=>front(M,u)?1000:M.stats(u).heal>0?spec.priority:
    spec.archers*(M.stats(u).reach>=3?15:0)+M.stats(u).mp
  return units.filter(u=>soldier(u)&&u.id!==lord.id)
    .sort((a,b)=>weight(b)-weight(a)||M.distance(lord,a)-M.distance(lord,b)||a.id-b.id).slice(0,spec.n)
}
// Use the normal queue for purchases and upgrades. Once we assemble the
// formation the turn ends immediately, so guards cannot wander off again.
export function defend(M,ctx,plan,log=[]){
  return initial=>{
    const spec=plan[initial.round]
    const driver=ctx.fallback(initial)
    if(!spec)return driver
    let active=false,goal,ids=[],lordMoved=false,opened=false
    const moved=[]
    return {next(v=initial){
      const s=M.v4Visible(v)
      const lord=s.units.find(u=>soldier(u)&&u.type==='leader')
      if(!lord)return driver.next(v)
      let original
      if(!active){
        original=driver.next(v)
        if(original.kind!=='end'&&!(original.kind==='move'&&
          (spec.lock==='early'||spec.lock==='lord'&&original.id===lord.id)))return original
        active=true
        goal=destination(M,s,lord,spec.site)
        ids=order(M,s.units,lord,spec).map(u=>u.id)
      }
      const emit=(action,role)=>{
        opened=true
        if(action.id)moved.push(action.id)
        ctx.notify({round:s.round,stage:'bastion',role,goal,action,...(original?{original}:{})})
        return action
      }
      if(!lordMoved){
        lordMoved=true
        const action=chooseLord(M,s,lord,goal)
        if(action)return emit(action,'lord')
      }
      while(ids.length){
        const id=ids.shift(),u=s.units.find(t=>t.id===id)
        if(!u||!soldier(u)||u.acted||!u.mp)continue
        const action=escort(M,s,lord,u,spec)
        if(action)return emit(action,front(M,u)?'guard':M.stats(u).heal?'heal':'block')
      }
      log.push({round:s.round,position:pos(lord),moved,...formation(M,s,lord)})
      if(!opened&&original?.kind!=='end')return emit({kind:'end'},'hold')
      return {kind:'end'}
    }}
  }
}
