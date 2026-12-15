// Optional positional credit for the tactical Q, greedy actions and whole-turn
// search. All quantities refer to side zero even when evaluating a reply.
;(()=>{
  'use strict'
  const M=globalThis.MV
  function delta(before,after,discount=1,terminal=false){
    if(!Number.isFinite(before)||!terminal&&!Number.isFinite(after)||
        !Number.isFinite(discount)||discount<0||discount>1)throw Error('Invalid positional estimate')
    return (terminal?0:discount*after)-before
  }
  function shape(q,before,after,{discount=1,weight=1,terminal=false}={}){
    if(!Number.isFinite(q)||!Number.isFinite(weight))throw Error('Invalid positional weight or Q')
    return q+weight*delta(before,after,discount,terminal)
  }

  // Compute the root once, never reuse projections across mutations of a
  // live game. A chain of discounted changes telescopes to the leaf change.
  function evaluator(root,opts,plies){
    const {potential=M.v132Potential,potentialOptions,weights,weight=1,discount=1}=opts
    shape(0,0,0,{discount,weight})
    const gamma=discount**plies
    const phi=s=>weight?potential(s,potentialOptions).value:0
    const before=phi(root)
    return state=>{
      // Absorbing outcomes are exact, even if every defender just vanished.
      // An ordinary end command merely passes initiative to the next side.
      if(state.phase!=='playing')return state.phase==='won'?1:-1
      const s=M.v4Visible(state)
      const base=M.ehpSixValue(s,weights)
      const change=weight*delta(before,phi(s),gamma)
      if(!change||Math.abs(base)>=.98)return base
      // ehpSixScore compresses raw effective HP as .98 * tanh(hp / 200).
      // Add the residual in HP units before compression. Terminal wins and
      // losses must remain outside the range of nonterminal estimates.
      return .98*Math.tanh(Math.atanh(base/.98)+change/200)
    }
  }

  function observed(s,a){
    if(!s.fog)return true
    for(const id of [a.id,a.target])if(typeof id==='number'&&!s.units.some(u=>u.id===id))return false
    if(a.kind==='travel'){
      const actor=s.units.find(u=>u.id===a.id)
      const link=actor&&M.portalAt(s,actor)
      return !!link?.can&&M.explored(s,link.to)
    }
    if(a.kind==='move'){
      const move=M.moves(s,a.id).find(p=>!M.distance(a,p))
      return !!move&&move.path.every(p=>M.explored(s,p))
    }
    return a.x===undefined||a.y===undefined||M.explored(s,a)
  }

  // Greedy comparison of legal commands supplied by the caller. The engine
  // samples on independent forks. Average *scores* after resolving each roll,
  // including exact hit/miss mixtures for single true-damage skills.
  function rank(s,actions,options={}){
    if(s.phase!=='playing'||s.side)return []
    const {samples=4}=options
    if(!Number.isInteger(samples)||samples<1||samples>128)throw Error('Invalid sample count')
    const root=M.v4Visible(M.strategyFork(s,0))
    const evaluate=evaluator(root,options,1)
    const current=M.ehpSixValue(root,options.weights),ranked=[]
    for(const [index,action] of actions.entries()){
      if(!action||!observed(root,action))continue
      let score=0,winProbability=0,lossProbability=0
      const draws=M.ehpOutcomes(root,action,samples,(copy,p)=>{
        score+=p*evaluate(copy)
        if(copy.phase==='won')winProbability+=p
        if(copy.phase==='lost')lossProbability+=p
      })
      if(draws)ranked.push({action,index,score,change:score-current,winProbability,lossProbability,...draws})
    }
    return ranked.sort((a,b)=>b.score-a.score||a.index-b.index)
  }

  // Same shortlist, common random samples and alpha-beta bounds as the
  // original minimax. One search ply is one side's complete activation.
  function search(s,options={}){
    if(!M.canSearchStrategy(s))return null
    const evaluate=evaluator(M.v4Visible(s),options,options.depth??4)
    return M.strategySearch(s,{...options,evaluate})
  }
  M.v132Value=Object.freeze({delta,shape,rank,search})
})()
