// At turn boundaries use the last unspent move to put the commander
// behind the firing line. Do not spend the army's regular recruitment turn.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const {near,move,sum,item,act}=M.v11Orders
  const exposed=(c,p)=>{
    const {foes,range}=c
    return sum(foes,v=>{
      const r=range.get(v),t=d(p,v)-r.reach
      if(v.type==='leader'&&t>0||v.guard&&t>0)return 0
      return t<=0?2:t<=r.mp?1.25:Math.max(0,5+r.mp-t)*.105
    })
  }
  function escape(c,s,home,always){
    const {chief:u,foes,range,line,map}=c
    if(!u.mp||u.acted||u.guard||s.round<4)return
    const posts=map.spawns.filter(p=>p.side&&p.type==='leader')
    const wide=foes.length===0&&!!s.fog
    if(!always&&exposed(c,u)<.4)return
    const merit=p=>{
      const rad=d(home,p)
      const blind=s.fog&&!M.explored(s,p)
      const cover=blind?20:M.evasion(c.s,{...u,x:p.x,y:p.y})
      const allies=sum(line,b=>d(p,b)<=1)
      const gap=near(p,wide?posts:foes)
      const risk=exposed(c,p)
      const fort=blind?0:M.defensePreview(c.s,u,p)?.damage??0
      return cover*.19+Math.min(3,allies)*.9+Math.min(wide?45:14,gap)*1.55-
        rad*.5-Math.max(0,rad-3)*3-risk*13-fort*2
    }
    let best=merit(u)+(always?.2:1.25),choose
    for(const p of M.moves(s,u.id,true,true)){
      if(p.cost>2&&d(home,p)>3&&exposed(c,u)<1)continue
      const value=merit(p)
      if(value>best){best=value;choose=p}
    }
    if(choose)return move(u,choose)
  }
  M.v131Screen=(s,k=0,model=M.v13Model,search=true)=>{
    const round=s.round,home=M.mapOf(s).spawns.find(p=>p.type==='leader'&&!p.side)
    const base=k<2?M.v131Cohort(s,5,model,search):k<4?M.v131Cohort(s,2,model,search):M.v13Turn(s,model,search)
    let initial=true,ending=false,spent=false
    return {plan:{name:'screen'+k},index:k,next(live=s){
      if(live.phase!=='playing'||live.round!==round||live.side)return null
      if(initial){
        initial=false
        const lord=live.units.find(u=>!u.side&&u.type==='leader')
        if(lord&&!lord.acted&&d(lord,home)){
          const step=M.moves(live,lord.id,true,true).find(p=>!d(p,home))
          if(step)return move(lord,step)
        }
      }
      if(!ending){
        const a=base.next(live)
        if(a&&a.kind!=='end')return a
        ending=true
      }
      if(!spent){
        spent=true
        const c=M.v7Context(M.v4Visible(live)),a=escape(c,live,home,k%2)
        if(a)return a
      }
      return {kind:'end'}
    }}
  }
})()
