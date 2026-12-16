// Finite, interruptible plans. The executor rechecks the live budget, reach,
// threat, occupancy and attack results after every order. The program only
// chooses the sequence of objectives, never a list of future commands.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const plans={
    foundation:[[7,'industry'],[6,'arsenal']],
    muster:[[5,'fund'],[3,'column'],[3,'burst']],
    veterans:[[7,'arsenal'],[4,'lock']],
    momentum:[[4,'column'],[3,'lock'],[3,'column'],[3,'burst']],
    relief:[[3,'fund'],[4,'arsenal'],[4,'column'],[4,'lock']],
    siege:[[4,'lock'],[3,'column'],[5,'flank']],
    reinforcement:[[4,'fund'],[4,'column'],[4,'burst']],
    spearhead:[[4,'arsenal'],[5,'column'],[3,'lock']]
  }
  M.v137Programs=Object.freeze(plans)
  M.v137Duration=name=>plans[name].reduce((total,[span])=>total+span,0)
  M.v137Step=(name,age)=>{
    if(name==='base'||age<0)return 'base'
    for(const [span,arm] of plans[name]){
      if(age<span)return arm
      age-=span
    }
    return 'base'
  }
  M.v137Names=Object.freeze(['base',...Object.keys(plans)])
  M.v137Execute=(s,base,name,age,track)=>{
    if(!base)return null
    const arm=M.v137Step(name,age)
    if(arm==='base')return base
    const ctx=M.v7Context(M.v4Visible(s))
    const {chief,threats,range,map}=ctx
    const danger=chief.hp<23||threats.length>=3||threats.length&&range.get(chief).hp-chief.hp>=16
    // Never spend the last town slots on an attack plan when victory also
    // requires construction. Defer to the original city objective handler.
    const urgent=map.rules.city&&map.limit-s.round<=6&&
      (M.ecoCount(ctx.s,0)<map.rules.buildings||map.rules.project!=='off'&&M.projectLevel(ctx.s,0)<3)
    if(danger||urgent)return base
    const observe=track?key=>track(name+'/'+arm+'/'+key.replace(arm+'/','')):null
    return ['industry','arsenal','lock'].includes(arm)?M.v137Operation(s,base,arm,observe):
      M.v136Option(s,base,arm,observe)
  }
})()
