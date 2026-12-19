// Research only. No hidden board access or sampling. Run on a protected
// decision view and discard any recommendation after one real command.
const owner=(s,id)=>s.units.find(u=>u.id===id)
function odds(M,s,id,target,index){
  const f=M.preview(s,id,target,index)
  if(!f)return
  const u=owner(s,id),t=owner(s,target)
  const {dealt,kill,loss,taken}=M.exchangeOdds(u,t,f)
  const {damage,strikes,chance}=f.attacker
  return {damage,strikes,chance,dealt,kill,loss,taken}
}
function simulate(M,s,id,target,index,actions){
  const state={...s,units:structuredClone(s.units),commands:structuredClone(s.commands),bag:{...s.bag}}
  for(const a of actions){
    const ok=a.kind==='order'?M.command(state,a,[]):M.itemAction(state,owner(state,id),a,[])
    if(!ok)return
  }
  return odds(M,state,id,target,index)
}
export const variants=['order','gear','joint']
export function reach(M,v,mode='joint'){
  if(!variants.includes(mode))throw Error('Unknown finishing mode')
  if(v.side!==0||v.phase!=='playing')return
  const s=M.v4Visible(v),pool=s.commands?.[0]
  if(!pool||pool.used||pool.points<M.commandTypes.charge.cost)return
  const alive=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
  const lords=s.units.filter(t=>t.side&&t.type==='leader'&&alive(t)&&(!s.fog||M.explored(s,t)))
  if(!lords.length)return
  let best
  for(const u of s.units){
    if(u.side||u.acted||!alive(u))continue
    const rank=M.stats(u)
    for(const t of lords){
      const gap=M.distance(u,t)
      if(gap>rank.reach)continue
      for(const [index,w] of rank.attacks.entries()){
        if(w.reach<gap)continue
        const before=odds(M,s,u.id,t.id,index)
        if(!before)continue
        const actions=[]
        if(mode!=='order'&&!u.gear&&M.usable(s,u,'prism'))
          actions.push(M.v11Orders.item(u,'prism','equip'))
        if(mode!=='gear')actions.push({kind:'order',order:'charge',id:u.id})
        if(!actions.length)continue
        const after=simulate(M,s,u.id,t.id,index,actions)
        if(!after||after.kill<=before.kill||after.kill<.1)continue
        const gain=after.kill-before.kill
        if(!best||gain>best.gain)best={action:actions[0],target:t.id,hp:t.hp,index,
          planned:actions,step:actions[0].kind,gain,before,after}
      }
    }
  }
  return best
}
