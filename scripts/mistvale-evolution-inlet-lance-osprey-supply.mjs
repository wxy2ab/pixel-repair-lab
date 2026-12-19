// Preview only deterministic town and inventory orders on an isolated
// public board. A failed attempt discards its trades before the fallback.
function privateBoard(M,v){
  const view=M.v4Visible(v)
  if(view===v)throw Error('Expected a separate public view')
  // Replace even an inaccessible config identifier without reading it.
  view.config=Object.defineProperties({},{
    ...Object.getOwnPropertyDescriptors(view.config),seed:{value:0,enumerable:true}
  })
  const s=M.strategyFork(view,0)
  if(s===v||s.config===v.config||s.units===v.units||s.gold===v.gold||
    s.bag===v.bag||s.eco&&s.eco===v.eco)throw Error('Expected a detached supply board')
  return s
}
function attempt(M,v,id,type){
  const s=privateBoard(M,v),u=s.units.find(t=>!t.side&&t.id===id)
  const lesson=type==='vigor',gear=type==='cloak'
  if(!u||v.units.includes(u)||(lesson?u.training?.attribute:gear?u.gear:u.tonic))return null
  const orders=M.v11Orders,actions=[],before=orders.funds(s)
  let trades=0
  if(lesson||!s.bag[type]){
    if(!s.eco)return null
    for(;;){
      const a=lesson?orders.lesson(s,u,type):orders.craft(s,type)
      if(a?.kind!=='economy')return null
      const trade=a.op==='buy'||a.op==='sell'
      if(trade){
        if(++trades>4||!['wood','stone','metal','gem','crystal'].includes(a.type))return null
      }else if(a.op!==(lesson?'train':'craft')||a.type!==type||lesson&&a.id!==id)return null
      if(!M.ecoAct(s,a,[]))return null
      actions.push(a)
      if(!trade)break
    }
  }
  if(!lesson){
    const a={kind:gear?'equip':'use',id,item:type}
    if(!M.itemAction(s,u,a,[]))return null
    actions.push(a)
  }
  const price=before-orders.funds(s)
  if(!Number.isFinite(price)||price<0)return null
  return {actions,price,type,trades}
}
export function supply(M,v,mode){
  if(v.phase!=='playing'||v.side!==0||!v.bag||!v.config)return null
  const lord=v.units.find(u=>u.side===0&&u.type==='leader'&&u.hp>0&&!u.z&&!u.guard&&!u.transport)
  if(!lord)return null
  const plan=t=>attempt(M,v,lord.id,t)
  if(mode==='vigor')return plan('vigor')??plan('cloak')
  if(mode==='mist'&&!lord.tonic)return plan('veilmist')??plan('oakbalm')
  return null
}
