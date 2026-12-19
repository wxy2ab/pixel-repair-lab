// The old game schedules a window, never the destinations or an attacker.
// Finish the ordinary turn before spending the leader's remaining movement.
const xy=u=>({x:u.x,y:u.y,z:u.z??0})
const ruler=s=>s.units.find(t=>!t.side&&t.hp>0&&t.type==='leader')
export function back(M,v,s,u){
  const d=M.distance,known=p=>!s.fog||M.explored(s,p)
  if(!u.mp||u.acted||u.guard||u.transport)return
  const alive=s.units.filter(t=>t.hp>0&&!t.guard&&t.id!==u.id&&Number.isFinite(d(t,u))&&known(t))
  const friends=alive.filter(t=>!t.side),foes=alive.filter(t=>t.side>0)
  const map=M.mapOf(s),tiles=(map.layers?.[u.z??0]??map).tiles
  const safe=p=>known(p)&&!M.wildAt?.(s,p)&&!M.defensePreview?.(s,u,p)
  const choices=M.moves(v,u.id,false).filter(p=>d(p,u)<Infinity&&p.cost<=u.mp&&
    tiles[p.y][p.x]!=='w'&&safe(p)&&p.path.every(safe))
  const score=p=>{
    const ally=friends.filter(t=>d(p,t)===1)
    const gap=Math.min(35,...foes.map(t=>d(p,t)))
    const exposure=foes.reduce((sum,t)=>sum+Math.max(0,13-d(t,p)),0)
    const center=friends.reduce((sum,t)=>sum+d(p,t),0)/Math.max(1,friends.length)
    const tile=tiles[p.y][p.x]
    const shield=ally.some(t=>['line','armor'].includes(M.formation(t)))
    return 5*gap-.9*exposure+Math.min(11,center)*.65+4*shield+
      4*ally.some(t=>M.stats(t).heal>0)+5*(tile==='f')+3*['h','k','c','v'].includes(tile)-
      (foes.length?0:.4*d(p,u))
  }
  const rank=[u,...choices].map(p=>({p,value:score(p)})).sort((a,b)=>b.value-a.value)
  if(rank[0].p!==u)return {kind:'move',id:u.id,...xy(rank[0].p)}
}
function supply(M,s,u){
  const {craft,lesson}=M.v11Orders
  const equip=(item,kind)=>M.usable(s,u,item)?{kind,item,id:u.id}:
    !s.bag[item]&&M.economy.recipes[item]?craft(s,item):undefined
  if(u.hp+9<=M.stats(u).hp){
    const heal=equip('potion','use')
    if(heal)return heal
  }
  const guard=!u.gear&&equip('cloak','equip')||lesson(s,u,'vigor')||
    !u.tonic&&equip('oakbalm','use')
  if(guard)return guard
  const p=s.commands?.[0]
  if(p&&!p.used&&p.points>=2)return {kind:'order',id:u.id,order:'ward'}
}
export function sanctuary(M,ctx,task,log){
  return live=>{
    const {round}=live
    if(round<task.start||round>task.stop)return ctx.fallback(live)
    let driver,closed=false,prep=0
    return {next(v=live){
      const s=M.v4Visible(v),u=ruler(s)
      const issue=(stage,action)=>{
        if(action.kind==='economy'&&!M.economy.quote(s,action))throw Error('Invalid economy action')
        ctx.notify({round,stage,action,from:xy(u),hp:u.hp})
        return action
      }
      if(!driver){
        if(u&&prep++<14){
          const action=supply(M,s,u)
          if(action)return issue('supply',action)
        }
        driver=ctx.fallback(v)
      }
      if(closed)return {kind:'end'}
      const regular=driver.next(v)
      if(regular.kind!=='end')return regular
      closed=true
      const move=u&&back(M,v,s,u)
      log.push({round,lord:u?{...xy(u),id:u.id,hp:u.hp,gear:u.gear??null,mp:u.mp,acted:!!u.acted}:null,move:move??null})
      return move?issue('withdraw',move):regular
    }}
  }
}
