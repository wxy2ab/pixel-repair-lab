import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'

export function priority(turn){
  const visible=turn.targets.reduce((n,t)=>Math.max(n,t.ready),0)
  const attack=turn.least==null?0:32/(4+turn.least)
  const urgency=turn.damage>=turn.hp?3:Math.min(2,turn.damage/18)
  return (turn.remaining===1?2:0)+Math.min(3,turn.attacks)*.8+attack+
    Math.min(4,visible)*.38+urgency+.1*Math.min(3,turn.threats)
}
export function critical(study,edits=[]){
  const seen=new Set(edits.map(e=>e.round))
  return study.turns.filter(t=>t.round>=4&&!seen.has(t.round)&&(t.damage||t.targets.length||t.attacks||t.threats))
    .sort((a,b)=>priority(b)-priority(a)||b.round-a.round).slice(0,4)
}
export function order(page){
  return page.studies.map(s=>{
    const key=critical(s)[0]
    const score=(key?priority(key):0)-s.y.actions/5000
    return {arm:s.arm,score}
  }).sort((a,b)=>b.score-a.score)
}
export function offers(M,mask,map,seat,data,study,edits){
  const points=critical(study,edits)
  if(!points.length)return []
  const wanted=new Map(points.map(p=>[p.round,p])),last=Math.max(...wanted.keys())
  const choices=[],game=open(map.config)
  const tested=new Map()
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    for(const [offset,[k,r,was]] of data.trace.entries()){
      if(r>last)break
      const p=wanted.get(r)
      if(k===seat&&p){
        const step=offset-p.offset
        const victim=was.kind==='attack'&&game.s.units.find(u=>u.id===was.target)
        const direct=victim?.type==='leader'
        const order=was.kind==='order'||was.kind==='use'
        const hit=p.attacks>0
        if(!step||direct||order||step<=20&&hit&&was.kind==='move'){
          const live=game.view()
          live.config.seed=0
          const methods=[]
          if(p.targets.length||hit){
            methods.push('volley','rush')
            if(!step||direct)methods.push('finish','advance','rotate')
          }
          if(!step&&(p.received||p.threats))methods.push('retreat','wall','cover','finish')
          for(const method of new Set(methods)){
            const key=r+'/'+method
            if((tested.get(key)??0)>=2)continue
            // Stop after the first proposed action. The inert fallback
            // prevents mutation of the opening controller's memories.
            const driver=tactic(M,{notify(){}},()=>({next(){}}),method)
            const action=mask.wrap(driver)(live).next(live)
            if(!action||JSON.stringify(action)===JSON.stringify(was))continue
            tested.set(key,(tested.get(key)??0)+1)
            const goal=method==='retreat'||method==='wall'||method==='cover'?'protect':
              method==='volley'||method==='rush'?'strike':'support'
            choices.push({round:r,step,method,action,was,offset,goal,direct,priority:priority(p),
              previous:{received:p.received,attacks:p.attacks,least:p.least,remaining:p.remaining,damage:p.damage}})
          }
        }
      }
      assert.ok(game.act(was))
    }
    return choices
  }finally{game.dispose()}
}
const id=c=>c.round+'/'+c.step+'/'+c.method
const key=c=>c.offset+'/'+JSON.stringify(c.action)
export function propose(candidates,history,attempts,hash){
  const siblings=attempts.filter(t=>t.before.hash===hash)
  const used=new Set(siblings.map(t=>id(t.proposal)))
  const commands=new Set(siblings.map(t=>key(t.proposal)))
  const stale=attempts.length>=2&&attempts.slice(-2).every(t=>!t.accepted)
  const ranked=[]
  for(const c of candidates){
    if(used.has(id(c)))continue
    const h=history[c.method]??{n:0,won:0,improved:0}
    const seen=attempts.filter(t=>t.proposal.method===c.method).length
    const rounds=siblings.filter(t=>t.proposal.round===c.round).length
    const price=(h.won+.4*h.improved+1)/(h.n+5)
    const value=c.priority*.48+price*2+(c.goal==='strike'?2.2:c.goal==='protect'?.65:0)+
      (c.direct?.2:0)-Math.min(c.step,10)*.013-(stale?1.8:.75)*seen-.23*rounds-
      (commands.has(key(c))?1.6:0)
    ranked.push({...c,stale,value:Math.round(value*1e6)/1e6})
  }
  return ranked.sort((a,b)=>b.value-a.value)[0]
}
export function learn(history,t){
  const h=history[t.proposal.method]??={n:0,won:0,improved:0}
  h.n++
  if(t.accepted){
    if(t.before.win)h.improved++
    else h.won++
  }
}
