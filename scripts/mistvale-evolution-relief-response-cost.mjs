// Price one or more guard destinations on a *public* firing board.
// Pre-shot: project only the shooter's landing, pass attack and odds.kill.
// Post-shot: use M.v4Visible(view), omit both. Rebuild on each new board.
// The caller must separately check cover geometry and protection of the lord.
import {landings} from './mistvale-evolution-contact-field.mjs'
import {firepower} from './mistvale-evolution-sentry-strike.mjs'

const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
export function quotes(M,board,guardId,attack=null,kill=0){
  // Summed exchange branches can produce 1 + Number.EPSILON.
  if(!Number.isFinite(kill)||kill< -1e-9||kill>1+1e-9||(!attack&&kill))throw Error('Bad target survival probability')
  kill=Math.max(0,Math.min(1,kill))
  if(board.side!==0||board.phase!=='playing'||!board.units.some(u=>u.id===guardId&&!u.side&&
    u.hp>0&&!u.z&&!u.transport&&!u.guard&&!u.acted))return ()=>null
  const cells=landings(M,board,guardId).filter(p=>!p.special&&!p.z)
  const pick={attack:attack??{target:null},x:{kill}}
  const free=firepower(M,board,guardId,pick,cells)
  return dest=>{
    if(!dest)return null
    const p=cells.find(c=>same(c,dest))
    if(!p)return null
    const fixed=firepower(M,board,guardId,pick,[p])
    return {free:free.best,fixed:fixed.best,price:Math.max(0,free.best-fixed.best),
      retainsHalf:fixed.best>=.5*free.best,canFire:fixed.available,couldFire:free.available,target:fixed.target}
  }
}
export function sameShotCost(M,board,guardId,dest,attack=null,kill=0){
  return quotes(M,board,guardId,attack,kill)(dest)
}
