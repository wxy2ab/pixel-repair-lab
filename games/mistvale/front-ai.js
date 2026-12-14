// Compare all five coordinated plans on each new turn. Deployment uses
// only the public board and isolated one-turn previews, never search labels.
;(() => {
  'use strict'
  const M=globalThis.MV
  const text=(zh,en)=>({zh,en})
  function frontValues(x,model=M.frontPolicy){
    if(!model||model.version!==1||x.length!==model.width)return [0,0]
    const z=x.map((v,j)=>Math.max(-4,Math.min(4,(v-model.mean[j])*model.scale[j])))
    let search=0,terminal=0
    for(const row of model.network){
      let h=row[z.length]
      for(let j=0;j<z.length;j++)h+=row[j]*z[j]
      const a=Math.tanh(h)
      search+=row[z.length+1]*a
      terminal+=row[z.length+2]*a
    }
    return [search,terminal]
  }
  function explain(s,style){
    const map=M.mapOf(s),remaining=map.limit-s.round+1
    const lord=s.units.find(u=>!u.side&&u.type==='leader')
    const incoming=(map.waves??[]).filter(w=>w.round>s.round&&w.round<=s.round+2)
      .reduce((k,w)=>k+w.spawns.length,0)
    const threats=s.units.filter(u=>u.side&&M.distance(u,lord)<=M.stats(u).reach+M.stats(u).mp).length
    const wound=s.units.filter(u=>!u.side&&u.hp<.75*M.stats(u).hp).length
    const p=M.progress(s)
    if(style==='wings'&&M.frontSites(map).goals.length)
      return text('还差 '+(p.required-p.current)+' 个目标点，沿两翼分派队伍，避免多人争同一处。','Need '+(p.required-p.current)+' more objectives. Spread the wings to cover separate points.')
    if(style==='screen'&&threats)
      return text('有 '+threats+' 名敌人可能接近领主。收紧防线，优先拦截。',threats+' enemies could reach the commander. Screen the approach.')
    if(style==='rally'&&wound)
      return text('有 '+wound+' 名队员生命低于四分之三。靠拢友军，利用村庄和治疗。',wound+' units are below 75% health. Seek support, villages and healing.')
    if(style==='spear'&&map.mission==='commander')
      return text('还剩 '+remaining+' 回合，集中攻击敌方领主，减少追击散兵。',remaining+' turns left. Concentrate on the opposing commander.')
    if(incoming&&map.mission==='hold')
      return text('两回合内将有 '+incoming+' 名援敌。守住主堡，预留拦截位置。',incoming+' reinforcements are due within two rounds. Keep an interception lane open.')
    return {
      line:text('兼顾前线支援、地形掩护和任务推进。','Balance forward pressure, cover and mission progress.'),
      spear:text('集中兵力突破敌方中军，压缩对方的回援空间。','Concentrate against the enemy center and cut off support.'),
      screen:text('靠近主力组成掩护，优先拦截能威胁领主的敌人。','Stay close to the main force and intercept threats.'),
      wings:text('分路争夺村庄，拉开对方的防线。','Contest villages along separate lanes.'),
      rally:text('收拢阵形，靠近能提供掩护或恢复的位置。','Regroup near cover and healing.'),
    }[style]
  }
  function frontPlan(s,blend=M.frontPolicy?.mix??0){
    const choices=M.frontOptions(s)
    if(!choices.length)return null
    const values=choices.map(row=>frontValues(row.x))
    const grades=values.map(([a,b])=>a*(1-blend)+b*blend)
    const center=grades.reduce((a,b)=>a+b)/grades.length
    const best=grades.indexOf(Math.max(...grades)),style=choices[best].style
    const scores=Object.fromEntries(choices.map(({style},i)=>[style,Math.round((grades[i]-center)*500)/10]))
    return {style,scores,reason:explain(s,style)}
  }
  Object.assign(M,{frontValues,frontPlan})
})()
