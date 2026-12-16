// Reuse the frozen hot-seat engine for both training and evaluation.
// A hire is illegal if another living hero has the same ID. The ordinary
// browser shop disables that offer even in fog. Reflect that availability
// in the private shop without revealing position, stats or owner.
import {createFFA,remnant} from './mistvale-v136-forks.mjs'
export function open(config){
  const game=createFFA(config)
  const board=game.view
  game.view=()=>{
    const v=board()
    if(v.fog){
      const unavailable=game.s.units.filter(u=>u.side&&u.hero&&u.type!=='leader').map(u=>u.hero.id)
      if(unavailable.length)v.hired=[...new Set([...(v.hired??[]),...unavailable])].sort()
    }
    return v
  }
  return game
}
export function play(game,players,onTurn,onAction){
  const {s}=game
  while(s.phase==='playing'){
    const k=game.side,initial=game.view()
    let orphan=!initial.units.some(u=>!u.side&&u.type==='leader')
    let driver=orphan?remnant():players[k](initial)
    if(orphan)game.remnantTurns[k]++
    onTurn?.(initial,k,driver)
    for(let i=0;;i++){
      if(i>=512)throw Error('Unbounded FFA turn')
      const v=i?game.view():initial,a=driver.next(v)
      onAction?.(v,k,a)
      game.act(a)
      if(s.phase!=='playing'||k!==game.side||a.kind==='end')break
      if(!orphan&&!s.units.some(u=>!u.side&&u.type==='leader')){
        orphan=true
        game.remnantTurns[k]++
        driver=remnant()
      }
    }
  }
  return game.result()
}
export function playFFA(config,...args){
  const game=open(config)
  try{return play(game,...args)}finally{game.dispose()}
}
