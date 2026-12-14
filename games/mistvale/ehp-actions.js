// Six combat quantities for two sides, three more for each extra side.
// A puzzle move is allowed to be worth zero military strength. Its actual
// mission progress and any terminal result remain separate.
;(()=>{
  'use strict'
  const M=globalThis.MV,keys=['hp','actual','potential']
  const empty=()=>({hp:0,actual:0,potential:0})
  function mission(s){
    const result={round:s.round}
    if(!s.fog&&!M.mapOf(s).frontDrill){
      const p=M.progress(s)
      if(Number.isFinite(p?.current)&&Number.isFinite(p?.required)){
        result.current=p.current
        result.required=p.required
      }
    }
    if(s.quest?.pair&&M.mapOf(s).duskIndex===4&&M.duskMold){
      result.steam=s.quest.steam
      result.moves=M.duskMold.distance(s.quest.pair)
    }
    if(s.puzzles){
      result.hints=s.puzzles.reduce((sum,p)=>sum+p.hints,0)
      result.solved=M.puzzleCount(s)
      result.active=s.puzzles.filter(p=>p.active).length
      // Use the built-in solver to measure remaining moves on *active*
      // puzzles. Undo, reset and hints never give artificial combat bonuses.
      result.moves=0
      for(const [id,p] of s.puzzles.entries())if(p.active&&!M.puzzleSolved(s,id)&&M.puzzleUnlocked(s,id)){
        const trial={...s,puzzles:structuredClone(s.puzzles),gold:s.gold.slice(),side:0,phase:'playing'}
        const def=M.mapOf(s).puzzles[id]
        for(let i=0;i<128;i++){
          const a=M.puzzleNext(def,trial.puzzles[id].board)
          if(!a||!M.puzzleAct(trial,{kind:'puzzle',op:'change',puzzle:id,...a},[]))break
          result.moves++
        }
      }
    }
    return result
  }
  function ehpBoard(state,goals=true){
    return M.ehpSnapshot(state,(s,v,contexts)=>{
      const teams=v.teams.map((t,side)=>{
        const ctx=contexts[side]
        if(v.phase!=='playing'||!ctx.own.length||!ctx.turns)return {...empty(),hp:t.hp}
        const army=M.ehpPotential(s,side,ctx)
        const unlocked=M.ehpInvestment(s,side,{...ctx,attackIncluded:true})
        // Reserve prices are already discounted for affordability, distance
        // and access. Only a fraction is deliverable in a single future turn.
        const potential=army+unlocked+.25*t.economy+.60*t.supplies
        const team={hp:t.hp,actual:t.threat,potential:Math.max(0,potential)}
        if(!Object.values(team).every(Number.isFinite))throw Error('Invalid combat projection')
        return team
      })
      return {side:s.side,phase:s.phase,teams,...(goals?{mission:mission(s)}:{})}
    })
  }
  function ehpAction(s,action,samples=16){
    if(s.phase!=='playing'||!action||!Number.isInteger(samples)||samples<1||samples>128)return null
    // Never inspect a hidden enemy as actor or target.
    if(s.fog&&s.side)return null
    const root=M.strategyView(s)
    if(s.fog&&[action.id,action.target].some(id=>typeof id==='number'&&!root.units.some(u=>u.id===id)))return null
    const board=ehpBoard(root)
    const before=board.teams,after=before.map(empty)
    const progress=Object.fromEntries(Object.keys(board.mission).map(k=>[k,0]))
    let win=0,loss=0,value=0
    const draws=M.ehpOutcomes(root,action,samples,(copy,weight)=>{
      const view=ehpBoard(copy)
      for(const [i,t] of view.teams.entries())for(const k of keys)after[i][k]+=weight*t[k]
      win+=weight*Number(view.phase==='won')
      loss+=weight*Number(view.phase==='lost')
      value+=weight*ehpSixScore(view)
      for(const k in progress)progress[k]+=weight*(view.mission[k]??board.mission[k])
    })
    if(!draws)return null
    const delta=before.map((t,i)=>Object.fromEntries(keys.map(k=>[k,after[i][k]-t[k]])))
    return {before,after,delta,mission:{before:board.mission,after:progress},
      change:value-ehpSixScore(board),winProbability:win,lossProbability:loss,partial:!!s.fog,...draws}
  }
  // Score full-turn search leaves. Keep the initiative with the side
  // that can actually act. Terminal states always outrank estimates.
  function ehpSixScore(board,weights=M.ehpSix??[1,1,.6,.4]){
    if(board.phase!=='playing')return board.phase==='won'?1:-1
    const total=board.teams.reduce((n,t,i)=>n+(i?-1:1)*
      (weights[0]*t.hp+weights[i===board.side?1:2]*t.actual+weights[3]*t.potential),0)
    return .98*Math.tanh(total/200)
  }
  const ehpSixValue=(s,w)=>ehpSixScore(ehpBoard(s,false),w)
  const ehpSixSearch=(s,options={})=>M.strategySearch(s,{...options,evaluate:ehpSixValue})
  Object.assign(M,{ehpBoard,ehpAction,ehpSixScore,ehpSixValue,ehpSixSearch})
})()
