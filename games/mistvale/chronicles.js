// Story objectives share action and save boundaries with the original atlas.
// Each book owns its chapter rules. Only scalar progress travels in a save.
;(() => {
  'use strict'
  const M=globalThis.MV
  const bookReport=(events,zh,en)=>events.push({kind:'objective',op:'book',side:0,message:{zh,en}})
  const bookFunded=s=>M.bookOf(s).funded?.(s)??true
  function bookProgress(s){
    const {current,required}=M.bookOf(s).progress(s)
    return {current:Math.min(current,required),required}
  }
  function completed(s){
    const p=bookProgress(s)
    return p.required>0&&p.current===p.required
  }
  function bookTurn(s,events){
    const result=M.bookOf(s).turn?.(s,events)
    if(result)return result
    if(completed(s))return ['won','chronicle']
  }
  function bookAfter(s,action,events){
    M.bookOf(s).after?.(s,action,events)
    if(s.phase==='playing'&&completed(s)){
      s.phase='won'
      s.reason='chronicle'
    }
  }
  function validBook(s){
    const b=M.bookOf(s)
    if(!s.quest||typeof s.quest!=='object'||Array.isArray(s.quest)||!s.eco||!b.valid(s))return false
    const {current,required}=bookProgress(s)
    return Number.isFinite(current)&&Number.isFinite(required)&&required>0&&current>=0&&
      (s.phase==='won')===(current===required)
  }
  // Use the actual attacking hex, including a proposed move in the preview.
  // The defender's supporters are reversed for a counterstrike by forecast.
  function bookTactics(s,u,v,adj,from,to,add,attack,retaliation){
    const b=M.bookOf(s)
    if(b.id==='grove'&&from==='f'&&M.clanOf(u)===2&&adj.allies.length)add(b.feature,15)
    if(b.id==='forge'&&'hck'.includes(to)&&M.clanOf(v)===3&&adj.protectors.some(p=>M.clanOf(p)===3))add(b.feature,-15)
    if(b.id==='sky'&&M.clanOf(u)===5&&(v.x-u.x)*(s.round%2?1:-1)>0)add(b.feature,20)
    b.tactics?.(s,u,v,adj,from,to,add,attack,retaliation)
  }
  Object.assign(M,{bookReport,bookFunded,bookProgress,bookTurn,bookAfter,validBook,bookTactics})
})()
