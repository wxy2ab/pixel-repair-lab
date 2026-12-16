// A tactical option can change the activation order of a small team.
// Leave production, the five-turn strategic plan and its memory to V13.8.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const kinds=['buff','debuff','heal','aura','screen','crossfire','pincer','volley']
  M.v139Names=Object.freeze(['base',...kinds])
  M.v139Model=Object.freeze({version:'13.9',weights:M.v139Weights})
  const byId=(s,id)=>s.units.find(t=>t.id===id)
  const count=(xs,f)=>xs.filter(f).length
  function features(c,p){
    const {s,chief,foes,range,line,map,threats}=c
    const target=byId(s,p.target),team=p.actors.map(id=>byId(s,id))
    const steps=p.actions.filter(a=>a.kind==='move')
    const destinations=team.map(u=>steps.find(a=>a.id===u.id)??u)
    const risk=u=>count(foes,v=>v!==target&&d(v,u)<=range.get(v).reach+range.get(v).mp)
    const direct=u=>count(foes,v=>v!==target&&d(v,u)<=range.get(v).reach)
    const riskNow=Math.max(...team.map(risk))
    const atRisk=Math.max(...destinations.map(risk))
    const free=line.filter(u=>!u.acted&&!u.guard&&!team.includes(u))
    const reach=u=>d(u,target)<=u.mp+range.get(u).reach
    const helpers=count(free,reach),victim=range.get(target)
    const damage=p.damage??0
    const x={gain:p.gain,value:p.value,damage,healing:p.healing??0,
      loss:p.loss??0,kill:p.kill??0,saved:p.saved??0,cost:p.cost??0,sp:p.sp??0,
      moves:steps.length,overkill:damage/target.hp,enemyHP:target.hp,
      risk:atRisk,riskChange:atRisk-riskNow,exposed:Math.max(...destinations.map(direct)),
      allies:count(free,u=>destinations.some(h=>d(h,u)<=2)),
      backup:helpers,shots:count(free,u=>d(u,target)<=range.get(u).reach),
      thin:Math.min(...team.map(u=>u.hp/range.get(u).hp)),heroes:count(team,u=>u.hero),
      ties:count(team,u=>u.hero?.bond),reach:victim.reach,
      cover:Math.min(...destinations.map((pos,i)=>M.terrainInfo(s,pos.x,pos.y,team[i],pos.z??0,range.get(team[i])).defense)),
      danger:threats.length,protect:+threats.includes(target),home:d(chief,target),
      lord:+(target.type==='leader'),ownLord:+team.includes(chief),lordHP:chief.hp,
      rivals:foes.length,army:line.length,near:count(foes,v=>d(v,target)<=3),
      sides:s.gold.length,eliminate:+(map.rules.victory==='eliminate'),fog:+!!s.fog,
      left:map.limit-s.round,order:s.commands?.[0]?.points??0}
    for(const k of kinds)x[k]=+(k===p.kind)
    for(const k in x)x[k]=Math.round(x[k]*1000)/1000
    return x
  }
  // This ordering prior only allocates search. Whether to replace the
  // original activation is learned from paired continuations.
  function priority(x){
    return x.gain+.24*x.value+12*x.lord+5*x.protect+7*x.kill-12*x.loss-
      2.5*x.exposed-1.1*Math.max(0,x.riskChange)-.6*x.sp
  }
  function proposals(s){
    const c=M.v7Context(M.v4Visible(s))
    if(!c.chief||!c.foes.length||!c.line.length)return []
    const rows=[]
    for(const p of [...M.v139Skills(s,c),...M.v139Formations(s,c)]){
      if(p.gain<=0||p.value<=0)continue
      const x=features(c,p)
      rows.push({...p,x,priority:priority(x)})
    }
    return rows.sort((a,b)=>b.priority-a.priority)
  }
  M.v139Proposals=proposals
  // The learned value is a difference against letting the parent play
  // normally. A score of zero buys no intervention.
  M.v139Q=(x,w=M.v139Weights)=>{
    if(!w)return 0
    return M.v138Value(x,w.trees)-w.margin
  }
  M.v139Pick=(rows,w)=>{
    let best=0,index=-1
    for(let i=0;i<rows.length;i++){
      const q=M.v139Q(rows[i].x,w)
      if(q>best){index=i;best=q}
    }
    return index
  }
  function legal(live,a){
    const u=byId(live,a.id)
    if(!u||u.side||!u.hp||u.acted)return false
    if(a.kind==='move')return M.moves(live,a.id,true,true).some(p=>!d(p,a))
    const s=M.v4Visible(live)
    if(a.kind==='skill')return !!M.skillPreview(s,a.id,a.skill,a.target)
    if(a.kind==='attack')return !!M.preview(s,a.id,a.target,a.attack)
    const pool=s.commands?.[0]
    return a.kind==='order'&&a.order==='charge'&&pool&&!pool.used&&pool.points>=3
  }
  const memory=new WeakMap()
  M.v139Carry=(before,after)=>{
    const v=memory.get(before)
    if(v&&after)memory.set(after,v)
    memory.delete(before)
  }
  M.v139Turn=(s,model=M.v139Model,search=true,running)=>{
    const wrap=v=>running?Promise.resolve(v):v
    if(!model||running&&!running())return wrap(null)
    const mem=model.memory??memory.get(s)??{}
    if(!model.memory)memory.set(s,mem)
    const base=M.v138Turn(s,{...M.v138Model,memory:mem},search)
    if(!base||running&&!running())return wrap(null)
    const rows=proposals(s)
    const pick=model.select?model.select(rows):model.greedy?0:M.v139Pick(rows,model.weights)
    const chosen=rows[pick],name=chosen?.kind??'base'
    const {round,seat}=s
    if(rows.length)model.trace?.({round,name,n:rows.length,skill:chosen?.actions.find(a=>a.kind==='skill')?.skill})
    let cursor=0
    return wrap({...base,index:M.v139Names.indexOf(name),plan:{name},next(live=s){
      if(running&&!running()||live.round!==round||live.seat!==seat||live.phase!=='playing'||live.side)return null
      if(chosen&&cursor<chosen.actions.length){
        const a=chosen.actions[cursor]
        if(legal(live,a)){
          model.track?.(name+'/'+a.kind)
          if(++cursor===chosen.actions.length)model.track?.(name+'/complete')
          return a
        }
        // A kill, revealed blocker or spent resource invalidates the suffix.
        // Never attack an unrelated target with a stale queued command.
        cursor=chosen.actions.length
        model.track?.(name+'/stop')
      }
      return base.next(live)
    }})
  }
})()
