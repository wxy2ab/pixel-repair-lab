// The duel admission rule and the three multiplayer heads are trained
// separately. A multiplayer refit cannot alter a duel decision.
;(()=>{
  'use strict'
  const M=globalThis.MV
  M.v12dPlans=Object.freeze({
    tide3:Object.freeze(['prior','hold','shoal','harbor']),
    tide4:Object.freeze(['prior','hold','shoal','harbor']),
    dusk4:Object.freeze(['prior','hold','vigil','night'])
  })
  M.v12dNames=Object.freeze(['prior','v12b','column','hold','shoal','harbor','vigil','night'])
  M.v12dModel=M.v12dWeights
  M.v12dGroup=s=>{
    const n=s.gold.length,race=M.stageConfig(s.config,s.chapter).race
    if(n===2)return 'duel'
    if(n===3&&race===4&&M.mapOf(s).rules.victory==='eliminate')return 'tide3'
    if(n===4&&(race===4||race===1))return race===4?'tide4':'dusk4'
    return 'unchanged'
  }
  // Opening context only. None of these fields change as units are
  // wounded, fog clears, or ownership of villages changes.
  M.v12dCell=(x,name)=>{
    switch(name){
      case 'economy':return x[18]?1:x[5]?2:0
      case 'fog':return x[3]
      case 'goal':return x[14]
      case 'city':return x[15]
      case 'income':return x[2]
      case 'large':return x[1]
      case 'gap':return x[19]>=8?1:0
      case 'close':return x[0]<0?1:0
      case 'project':return x[16]
      default:throw Error('Unknown opening feature')
    }
  }
  M.v12dBin=(x,keys)=>keys.map(k=>M.v12dCell(x,k)).join('/')
  M.v12dChoice=(x,model)=>{
    const values=model.cells[M.v12dBin(x,model.keys)]??model.mean
    if(model.fallback)return 'prior'
    return model.plans[values.indexOf(Math.max(...values))]
  }
  M.v12dPick=(s,model=M.v12dModel)=>{
    const group=M.v12dGroup(s)
    if(group==='unchanged')return 'prior'
    if(group==='duel'){
      if(!M.v12Eligible(s)||M.stageConfig(s.config,s.chapter).race!==4)return 'v12b'
      const map=M.mapOf(s),caps=M.townLimits(s)
      const key=map.fog?.mode==='all'?'full':'other'
      return model.duel[key].includes(caps.actions||0)?'column':'v12b'
    }
    return M.v12dChoice(M.v12MarshalInputs(s),model[group])
  }
  M.v12dTurn=function(s,model=M.v12dModel,search=true,running){
    if(!model||!M.v7Supported(s))return null
    if(running&&!running())return Promise.resolve(null)
    const name=M.v12dPick(s,model)
    let t
    switch(name){
      case 'v12b':t=M.v12bTurn(s,M.v12bModel,search,running);break
      case 'column':t=M.v12cOption(s,'column',search,running);break
      case 'prior':t=M.v12cTurn(s,M.v12cModel,search,running);break
      case 'hold':t=s.gold.length===3?M.v12cOption(s,'rampart',search,running):M.v12Triad(s,1,search,running);break
      case 'shoal':case 'harbor':t=M.v12Shoal(s,+(name==='harbor'),search,running);break
      case 'vigil':case 'night':t=M.v12Dusk(s,+(name==='night'),search,running);break
      default:throw Error('Unknown V12.4 plan')
    }
    const wrap=turn=>turn&&(!running||running())?{...turn,index:M.v12dNames.indexOf(name),plan:{name}}:null
    return running?Promise.resolve(t).then(wrap):wrap(t)
  }
})()
