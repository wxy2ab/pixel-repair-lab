// Survey ledger and per-realm progress. These read the same mask as the board.
;(() => {
  'use strict'
  const M=globalThis.MV
  const eye='<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M2 12Q12 -1 22 12Q12 25 2 12Z"/><circle cx="12" cy="12" r="3.5"/></svg>'
  function surveyMeter(s,z,T){
    const holder=document.getElementById('survey')
    holder.hidden=!s.fog
    if(!s.fog)return
    const percent=M.fogStatus(s,z)?.percent??100
    const label=T('本层探索度','Surveyed on this layer')+' '+percent+'%'
    holder.title=label
    holder.setAttribute('aria-label',label)
    holder.innerHTML=eye+'<b>'+percent+'%</b>'
  }
  function surveyPanel({s,selected:u,box,T,L,icon,btn},z){
    if(!s.fog)return
    const map=M.mapOf(s),plan=M.fogRules(map)
    const rows=M.realms(map).map(layer=>{
      const name=T(['地表','地下','天空'],['Surface','Depths','Sky'])[layer]
      const report=M.fogStatus(s,layer)
      const percent=report?.percent??100
      const label=report?report.known+' / '+report.total+T(' 格',' hexes'):T('此层无雾','Clear')
      return btn('layer:'+layer,icon(['surface','cave','sky'][layer])+
        `<span><b>${name}</b><small>${label}</small><i><em style="width:${percent}%"></em></i></span><strong>${percent}%</strong>`,
        layer===z?'current':'')
    }).join('')
    const scout=u&&!u.side?L(M.stats(u).name)+' · '+T('视野 ','Sight ')+M.visionRadius(s,u)+T(' 格',' hexes'):
      T('基础视野 ','Base sight ')+plan.sight+T(' 格',' hexes')
    box('survey',T('探索进度','Exploration'),`<section class="survey-view">
      ${plan.hint?'<p class="fog-note">'+L(plan.hint)+'</p>':''}
      <div class="survey-list">${rows}</div>
      <h3>${eye} ${scout}</h3>
      <p>${T('点选部队，沿雾边的亮点前进。沿途各格都会揭开视野，离开后本章仍然可见。高地和城墙视野 +1，飞行 +2，取最高值。险峰挡住视线。','Select a unit and follow the lights into the mist. Every step reveals terrain for this chapter. Hills and forts grant +1 sight, flight +2. The best bonus applies. Peaks block sight.')}</p>
      <p>${T('每队的视野至少覆盖自己的普通攻击射程。友军可替远程施法者探路，敌军从雾中出手时也会暴露位置。','Sight covers at least normal attack range. Scout ahead for longer spells. Attacking from the mist reveals the attacker.')}</p>
      ${btn('close',T('返回战场','Back to battle')+icon('end'),'gold')}
      </section>`)
  }
  function surveyDirection(map,p,T){
    const {w,h}=map.layers[p.z??0]
    const i=Math.floor(p.x*3/w)+3*Math.floor(p.y*3/h)
    return T(['西北','北部','东北','西部','中部','东部','西南','南部','东南'],
      ['Northwest','North','Northeast','West','Center','East','Southwest','South','Southeast'])[i]
  }
  Object.assign(M,{surveyMeter,surveyPanel,surveyDirection})
})()
