import {mix} from './mistvale-budget-drills.mjs'
const names=['campaign','units','creatures','abilities','heroes','studies','hero-ai','items','gear-advisor','pack-gear','scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library','transport','domains','world','fog-chapters','fog','super-items','super-economy','super-invest','super-growth','budget-weights','super-budget','duel-weights','super-duel','campaign-policy','search-weights','super-search','super-ai','front-maps','front-tactics','strategy-field','strategy-economy','strategy-supply','strategy-value','strategy-orders','strategy-search','strategy-model']
for(const file of names)await import('../games/mistvale/'+file+'.js')
export const M=globalThis.MV
export const dir=new URL('../training/mistvale/strategy-v1/',import.meta.url)
export {mix}
// No alteration to map generation, starting armies or the treasury. Each
// seed is a legal open, two-side expedition. Some samples start midgame.
export function lesson(index){
  const seed=331000000+index
  const draw=k=>mix(seed+Math.imul(k,0x79ba55))
  const config={seed,sides:2,mode:draw(1)%2?'war':'city',difficulty:draw(2)%4?2:1,
    race:draw(3)%6,richness:draw(4)%3+1,buildings:2+draw(5)%4,
    victory:draw(6)%4?'leaders':'eliminate',size:draw(7)%4?0:1,length:1}
  if(draw(8)%3===0)config.townLimits={actions:1+draw(9)%3,trade:1}
  let s=M.createExpedition(config)
  if(!M.canSearchStrategy(s))throw Error('Unsupported '+JSON.stringify(config))
  const path=[]
  for(let i=0,n=draw(10)%6;i<n;i++){
    const next=structuredClone(s),actions=[]
    for(let side=0;side<2&&next.phase==='playing';side++){
      // Vary specialization using the ordinary shop and actual costs.
      if(i<2&&draw(43+side)%3){
        const type=(i+draw(47+side))%2?'forge':'academy'
        const cmd={kind:'economy',op:'build',type}
        if(M.act(next,cmd))actions.push(cmd)
      }
      const a=M.strategyReplies(next)[draw(11+2*i+side)%3]
      M.strategyTurn(next,a,actions)
    }
    if(next.phase!=='playing')break
    s=next
    path.push(actions)
  }
  return {s,path}
}
export const orders={super:true,focus:0,style:'balanced',heroMode:'assist'}
