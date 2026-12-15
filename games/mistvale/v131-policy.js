// A stationary strategic choice, with a live tactical policy underneath.
// The choice uses public, immutable rules only, so a save does not need
// to carry model state. Every action still goes through the game engine.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const commands={
    prior:(s,k,m,q)=>M.v13Turn(s,m,q),
    c:(...args)=>M.v131Cohort(...args),
    f:(...args)=>M.v131Flow(...args),
    e:(...args)=>M.v131Economy(...args),
    a:(...args)=>M.v131Air(...args),
    x:(...args)=>M.v131Muster(...args),
    d:(...args)=>M.v131Rally(...args),
    p:(s,k)=>k===0?M.v13SupplyTurn(s):M.v12Fortress(s,1)
  }
  M.v131Names=Object.freeze(['prior','c5','e0','e1','a0','a1','a2','f0','f1','f2','x0','x1','x2','x3','d0','d1','p0','p1'])
  M.v131Model=Object.freeze({version:'13.1',prior:M.v13Model,choice:M.v131Weights})
  M.v131Inputs=({sides,mode,richness,size,victory,fog,townLimits:t={},race,project})=>{
    const caps=t.actions===1?'one':t.build||t.craft||t.train?'parts':t.actions?'many':'free'
    return [String(sides),mode,String(size),String(richness),victory,fog==='areas'?'partial':fog??'off',caps,String(race),
      project&&project!=='off'?'project':'plain',sides+'-'+victory,mode+'-'+caps]
  }
  M.v131Context=s=>{
    const config=M.stageConfig(s.config,s.chapter),m=M.mapOf(s),r=m.rules
    return M.v131Inputs({sides:s.gold.length,mode:r.city?'city':'war',richness:r.richness,size:config.size,
      victory:r.victory,fog:m.fog?.mode??'off',townLimits:M.townLimits(s),race:config.race,project:r.project})
  }
  M.v131Score=(x,model)=>{
    const scores=model.bias.slice()
    for(let i=0;i<x.length;i++){
      const effects=model.cells[i]?.[x[i]]
      if(effects)for(let k=0;k<scores.length;k++)scores[k]+=effects[k]
    }
    return scores
  }
  M.v131Pick=(x,weights)=>{
    const duel=x[0]==='2'&&x[1]==='war'&&x[4]==='leaders'&&Object.hasOwn(weights??{},'duel')
    const kind=x[6]==='free'?'open':duel?'duel':Number(x[7])>=4?'coast':'land'
    const head=weights?.[kind]
    if(!head)return 'prior'
    const scores=M.v131Score(x,head)
    const pick=head.arms[scores.indexOf(Math.max(...scores))]
    return head.guard?.[x[0]+'/'+x[6]]?.includes(pick)?'prior':pick
  }
  M.v131Turn=(s,model=M.v131Model,search=true,running)=>{
    if(!model||!M.v7Supported(s)||!s.units.some(u=>!u.side&&u.type==='leader'))return null
    if(running&&!running())return Promise.resolve(null)
    const key=M.v131Pick(M.v131Context(s),model.choice)
    const fn=commands[key==='prior'?key:key[0]]
    const driver=fn(s,Number(key.slice(1)),model.prior,search)
    if(!driver)return null
    const index=M.v131Names.indexOf(key)
    const turn={...driver,index,plan:{name:key}}
    if(!running)return turn
    return Promise.resolve(running()?{...turn,next:live=>running()?driver.next(live):null}:null)
  }
})()
