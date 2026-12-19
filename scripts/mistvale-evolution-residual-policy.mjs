// Search over public events and how long to commit. Only the search
// scheduler can see earlier attempts, never the units or the opponent.
import assert from 'node:assert/strict'
import {M} from './mistvale-v13-auto-search.mjs'
import {sortieFrame,triggers} from './mistvale-evolution-sortie-rules.mjs'
import {withOrders} from './mistvale-evolution-openings.mjs'

export function scheduleEvents(frames,records){
  const done=new Set(records.filter(t=>t.parent===0&&t.move.kind==='order')
    .map(({move:m})=>[m.round,m.name,3].join('/')))
  const plan=[],open=[]
  for(const {at,round,frame} of frames){
    if(!frame)continue
    for(const event of triggers){
      const mode=frame.events[event]
      if(!mode)continue
      if(open.some(t=>t.at===at&&t.mode===mode))continue
      open.push({at,round,event,mode})
    }
  }
  const first=[],rest=[]
  const fresh=new Set()
  for(const t of open){
    // Cover each different reason to leave first, then spread any
    // additional attempts across distant turns of the original game.
    const key=t.event
    if(!fresh.has(key))first.push(t)
    else rest.push(t)
    fresh.add(key)
  }
  const ordered=[...first]
  while(rest.length){
    const distance=a=>Math.min(...ordered.map(t=>Math.abs(t.round-a.round)))
    rest.sort((a,b)=>distance(b)-distance(a)||a.round-b.round)
    ordered.push(rest.shift())
  }
  for(let wave=0;wave<ordered.length+2;wave++){
    for(const [delay,duration] of [3,1,2].entries()){
      const t=ordered[wave-delay]
      if(!t)continue
      const key=[t.round,t.mode,duration].join('/')
      if(done.has(key))continue
      done.add(key)
      plan.push({...t,duration})
    }
  }
  return plan
}

// withOrders initializes the three-turn option, spends its first turn and
// retains the remaining turns in this seat's memory. Shorten only a new
// commitment. The action generator still receives the same first turn.
export function timedOrders(duration,fn,frames=null){
  assert.ok([1,2,3].includes(duration))
  return withOrders(()=>{
    const controller=M.v1313Turn
    let decisions=0
    M.v1313Turn=(v,m,...args)=>{
      if(!m?.decide)return controller(v,m,...args)
      const active=m.memory.sortie
      if(frames){
        frames.push({round:v.round,at:decisions,frame:sortieFrame(M,v)})
        const decide=m.decide
        m={...m,decide(...a){decisions++;return decide(...a)}}
      }
      const driver=controller(v,m,...args)
      if(!active&&m.memory.sortie){
        assert.equal(m.memory.sortie.left,2)
        if(duration===1)delete m.memory.sortie
        else m.memory.sortie.left=duration-1
      }
      return driver
    }
    return fn()
  })
}
