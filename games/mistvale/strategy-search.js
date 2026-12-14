// Bounded adversarial search. A ply is a side's entire turn. Limits
// apply to the candidate set, never to victory or combat resolution.
;(()=>{
  'use strict'
  const M=globalThis.MV
  function canSearch(s){
    if(s.phase!=='playing'||s.side!==0||s.gold.length!==2||s.fog||s.quest||s.mission)return false
    const m=M.mapOf(s)
    return !!m.frontDrill||!!(s.config&&s.eco&&m.rules&&!m.rules.puzzle&&!s.config.book&&
      !s.domains&&!s.shifts&&!s.wards?.length&&!m.docks?.length&&m.realms?.length===1&&m.realms[0]===0)
  }

  // Round-robin across categories so six legal recruits do not crowd
  // out an immediately usable item or a contested mine.
  function strategyShortlist(s,width=7){
    if(M.mapOf(s).frontDrill)return M.frontStyles.map(style=>({name:style,style}))
    const choices=M.strategyChoices(s)
    const grouped=new Map()
    for(const plan of choices){
      const role=plan.name
      if(!grouped.has(role))grouped.set(role,[])
      grouped.get(role).push(plan)
    }
    const top=(list,idx)=>list[idx%list.length]
    const result=[]
    const push=plan=>{if(plan&&!result.includes(plan))result.push(plan)}
    push(choices[0])
    const unit=s.units.find(u=>!u.side&&u.type==='leader')
    const offset=s.round+unit.x*7+unit.y*3+M.townRace(s,0)
    for(const role of ['recruit','march','supply']){
      const group=grouped.get(role)
      if(group)push(top(group,offset))
    }
    const pool=[...grouped].filter(([n])=>!['base','recruit','march','supply'].includes(n))
    for(let i=0;i<pool.length;i++)push(top(pool[(i+offset)%pool.length][1],offset))
    for(const more of choices)push(more)
    return result.slice(0,width)
  }
  const bounded=(v,n)=>Number.isInteger(v)&&v>0&&v<=n
  // Use the same independent rolls for all candidate plans at one ply.
  // The source of entropy must never be the player's live streams.
  function strategySearch(s,options={}){
    if(!canSearch(s))return null
    const {depth=4,width=7,replies=2,samples=2,prune=true,weights,evaluate=M.strategyValue}=options
    if(!bounded(depth,6)||!bounded(replies,3)||!bounded(width,1000)||!bounded(samples,16))
      throw Error('Invalid search budget')
    const root=M.strategyFork(s,0)
    const salt=root.units.reduce((n,u)=>Math.imul(n^(u.x+31*u.y+971*u.hp),16777619),2166136261)
    const plans=options.plans??strategyShortlist(root,width)
    const stats={turns:0,commands:0,leaves:0,cuts:0}
    function play(state,plan,ply,sample,record){
      const stream=(Math.imul(ply+1,0x9e3779b9)^Math.imul(sample+1,0x735a2d97)^salt^0x4356fa23)>>>0
      const next=M.strategyFork(state,stream)
      stats.turns++
      stats.commands+=M.strategyTurn(next,plan,record)
      return next
    }
    function visit(state,ply,alpha,beta,sample){
      if(ply===depth||state.phase!=='playing'){
        stats.leaves++
        return {score:evaluate(state,weights),line:[]}
      }
      const maximize=state.side===0
      let score=maximize?-Infinity:Infinity,line=[]
      for(const plan of M.strategyReplies(state).slice(0,replies)){
        const child=visit(play(state,plan,ply,sample),ply+1,alpha,beta,sample)
        if(maximize?child.score>score:child.score<score){
          score=child.score
          line=[plan.name,...child.line]
        }
        if(maximize)alpha=Math.max(alpha,score)
        else beta=Math.min(beta,score)
        if(prune&&beta<=alpha){stats.cuts++;break}
      }
      return {score,line}
    }
    const ranked=plans.map((plan,index)=>{
      const values=[],opening=[]
      for(let sample=0;sample<samples;sample++){
        const first=play(root,plan,0,sample,sample?null:opening)
        // Fresh bounds for each root: training needs exact comparisons,
        // including the rejected alternatives.
        values.push(visit(first,1,-1,1,sample))
      }
      const score=values.reduce((n,v)=>n+v.score,0)/samples
      return {index,plan,score,opening,line:[plan.name,...values[0].line],values:values.map(v=>v.score)}
    }).sort((a,b)=>b.score-a.score)
    return {ranked,stats}
  }
  Object.assign(M,{canSearchStrategy:canSearch,strategyShortlist,strategySearch})
})()
