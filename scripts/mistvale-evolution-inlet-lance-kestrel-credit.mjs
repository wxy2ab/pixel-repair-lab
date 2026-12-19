// Two independent decisions. The opening gate has no access to a
// delayed observation, terminal, game length or search priority.
import {recruit} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
export const empty=()=>({early:{},late:{}})
function keys(c,b,a){
  const edge=b+'>'+a,rule=c.n+'/'+c.goal
  return [[c.n,.30],[rule,.20],[edge,.15],[c.n+'/'+edge,.20],[+(c.slots===1)+'/'+edge,.15]]
}
function channel(bank,stage,b,a){
  if(stage!=='late'&&stage!=='early')throw Error('Unknown window')
  if(stage==='late'&&![b,a].every(k=>recruit.includes(k)))throw Error('Invalid continuation')
  return bank[stage]
}
export function allow(bank,c,stage,b,a){
  if(a===b)return true
  const t=channel(bank,stage,b,a)
  let edge=0
  for(const [k,w] of keys(c,b,a)){
    const r=t[k]
    if(!r)continue
    const penalty=.32*Math.sqrt(r.swings)
    edge+=w*(.70*(r.value-penalty)/(r.n+14)+.30*r.recent/(r.mass+8))
  }
  // Keep evaluating proposals after a rollback. The balance is updated
  // even when the player did not deploy this switch.
  return (t[c.n]?.debt??0)<2&&edge>.006
}
export function decay(bank){
  for(const table of Object.values(bank))for(const r of Object.values(table)){
    r.mass*=.85;r.recent*=.85;r.debt*=.85
  }
}
export function teach(bank,c,stage,b,a,paid){
  if(a===b)return false
  const table=channel(bank,stage,b,a),x=paid[b],y=paid[a]
  if(!x||!y||x.hash===y.hash)return false
  const swing=+y.win- +x.win
  const value=swing-.2*(+y.timeout- +x.timeout)
  for(const [k] of keys(c,b,a)){
    const r=table[k]??={n:0,mass:0,value:0,recent:0,swings:0,debt:0}
    r.n++;r.mass++;r.value+=value;r.recent+=value
    r.swings+=Math.abs(swing)
    r.debt=Math.max(0,r.debt-swing)
  }
  return true
}
export function decide(bank,c,b,first,last){
  if(!allow(bank,c,'early',b,first))return b
  return allow(bank,c,'late',first,last)?last:first
}
// The optimizer can prioritize the proposed R1 arm, including rejected
// proposals. A missing/uncertain comparison gets more exploration.
export function priority(bank,c,b,a){
  if(a===b)return 1
  const count=bank.early[c.n+'/'+b+'>'+a]?.n??0
  return 1+(allow(bank,c,'early',b,a)?.35:.8)/Math.sqrt(1+count/30)
}
