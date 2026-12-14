// The planning map is read-only. Movement and attacks go back to the
// ordinary confirmation handlers, so neither can bypass a defended site.
;(() => {
  'use strict'
  const M=globalThis.MV
  const key=M.villageKey
  const colors={'.':'#506748',r:'#866844',b:'#957144',w:'#2d617f',h:'#857548',f:'#285344',
    k:'#696076',v:'#826540',c:'#6a6967',m:'#36404a'}
  const coords=p=>(p.x+1)+','+(p.y+1)
  const point=p=>[36*p.x,41.57*(p.y+(p.x&1)*.5)]
  const hex='M-23 0 -11.5 -20 11.5 -20 23 0 11.5 20 -11.5 20Z'
  function diagram(ui,u,cells,rows,current,target){
    const {s,T,L,layerName}=ui
    const map=M.atLayer(s,u.z)
    const pieces=new Map([...s.units,...M.wildUnits(s)].filter(v=>v.z===u.z&&M.explored?.(s,v)!==false).map(v=>[key(v),v]))
    const active=new Map(rows.map((r,i)=>[key(r.cell),i]))
    const area=target?[...rows.map(r=>r.cell),u,target]:cells
    const bound=(fn,k)=>fn(...area.map(c=>c[k]))
    const x1=Math.max(0,bound(Math.min,'x')-1),x2=Math.min(map.w-1,bound(Math.max,'x')+1)
    const y1=Math.max(0,bound(Math.min,'y')-1),y2=Math.min(map.h-1,bound(Math.max,'y')+1)
    const view=[36*x1-26,41.57*y1-23,(x2-x1)*36+52,(y2-y1+.5)*41.57+46]
    const grid=[]
    for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
      const p={x,y,z:u.z},[cx,cy]=point(p)
      if(M.explored?.(s,p)===false){
        grid.push(`<path transform="translate(${cx} ${cy})" d="${hex}" fill="#172734" stroke="#0d1e2a"/>`)
        continue
      }
      const code=map.tiles[y][x],i=active.get(key(p)),row=rows[i],v=pieces.get(key(p)),enemy=v&&v.side!==u.side
      const border=v===target&&v?'#ff876e':row===current?'#ffe397':v===u?'#79e9ff':row?'#b0dad3':'#0d1e2a'
      const value=row?(target?Math.round(row.risk.dealt):row.cell.danger.length):null
      const fill=row?(target?'#1f615b':value>1?'#823d39':value?'#805632':'#275958'):colors[code]
      const caption=row?value:v?L(M.roles[M.formation(v)]).slice(0,1):{f:'♠',h:'▲',w:'≈',b:'=',k:'♜',v:'⌂',c:'▦',m:'◆'}[code]??''
      const text=layerName(p)+' · '+coords(p)+(v?' · '+L(M.stats(v).name):'')
      grid.push(`<g transform="translate(${cx} ${cy})" ${row?'data-cell="'+i+'"':''}><title>${text}</title>
        <path d="${hex}" fill="${fill}" stroke="${border}" stroke-width="${row===current||v===u||v&&v===target?3.5:1.3}" opacity="${v||row?1:.58}"/>
        ${v&&!row?`<circle r="15" fill="${enemy?'#8e3930':'#205973'}" stroke="${enemy?'#ffb09d':'#84e2ff'}" stroke-width="1.6"/>`:''}
        <text y="6" fill="${v||row?'#fff9dc':'#b4c5b8'}">${caption}</text>
        ${v===u?' <path d="M-7 -18h14L0 -10Z" fill="#8feeff"/>':''}</g>`)
    }
    const [x,y]=point(current.cell)
    const [tx,ty]=target?point(target):[x,y]
    const fraction=16/Math.max(1,Math.hypot(tx-x,ty-y))
    const line=target?`<line x1="${x+(tx-x)*fraction}" y1="${y+(ty-y)*fraction}" x2="${tx-(tx-x)*fraction}" y2="${ty-(ty-y)*fraction}" stroke="#ffe595" stroke-width="2.3" stroke-dasharray="4 5"/>`:''
    return `<svg class="plan-map" viewBox="${view.join(' ')}" role="img" aria-label="${T('点击数字更换站位','Choose a numbered position')}">
      ${grid.join('')}<g pointer-events="none">${line}<path d="${hex}" transform="translate(${x} ${y})" fill="#ffdf9115" stroke="#ffdf85" stroke-width="4"/></g></svg>`
  }
  function holding({T},u,p){
    const role=M.formation(u)
    const tips=[]
    if(M.stats(u).attacks.some(a=>a.range==='melee')){
      if(['line','armor'].includes(role)&&['c','b'].includes(p.code))
        tips.push(T('据险先击，近战受伤 −20%，被夹击时失效','Counter first and take 20% less melee damage unless flanked'))
      else if(role==='line')tips.push(T('迎击骑乘、飞行近战时先出手，夹击除外','Counter mounted or flying melee first unless flanked'))
      else if(role==='blade'&&p.code==='f')tips.push(T('林中伏击，近战反击先出手，夹击除外','Counter first in the woods unless flanked'))
    }
    if(p.code==='f')tips.push(T('两格外非魔法射击伤害 −15%','Incoming nonmagic shots from 2+ hexes −15%'))
    if(p.code==='h'&&M.stats(u).reach>1)tips.push(T('向两格及以外低处射击 +12%','Downhill shots from 2+ hexes +12%'))
    if(p.code==='k')tips.push(T('主堡防护 20%','Keep protection 20%'))
    return tips.length?`<div class="plan-protection">${tips.join(' · ')}</div>`:''
  }
  function showFormation(ui,u,requested){
    const {s,T,L,box,dialog,portrait,icon,btn,layerName}=ui
    const field=M.planField(s,u)
    if(!field)return
    const {cells,targets}=field
    const rank=M.stats(u)
    let target=targets.find(v=>v.id===requested)??targets[0], weapon=-1,baseline
    const option=(value,name,chosen)=>`<option value="${value}"${chosen?' selected':''}>${name}</option>`
    const name=v=>L(M.stats(v).name)+' · '+coords(v)
    function draw(pick){
      const rows=[]
      for(const cell of cells){
        if(!target){rows.push({cell});continue}
        const candidates=cell.rows.filter(r=>r.foe===target.id&&(weapon<0||r.index===weapon))
        if(candidates.length)rows.push({cell,...candidates.sort((a,b)=>b.score-a.score)[0]})
      }
      if(target)rows.sort((a,b)=>b.score-a.score)
      else rows.sort((a,b)=>a.cell.danger.length-b.cell.danger.length||b.cell.protectedIds.length-a.cell.protectedIds.length||
        b.cell.evade-a.cell.evade||a.cell.cost-b.cell.cost)
      const row=rows.find(r=>key(r.cell)===pick)??(target?rows[0]:rows.find(r=>r.cell.here))??rows[0]
      const p=row.cell
      const delta=n=> (n>0?'+':'')+Number(n.toFixed(1))
      const pinned=baseline&&baseline.cell===p&&baseline.index===row.index
      const impactDelta=(stat,label)=>{
        const n=row.odds.attacker[stat]-baseline.odds.attacker[stat]
        return n?' · '+label+' '+delta(n)+T(' 点',' pp'):''
      }
      const compare=baseline&&!pinned?`<div class="plan-delta">${T('对比 ','vs ')}${coords(baseline.cell)}
        ${target?' · '+T('造成 ','Dealt ')+delta(row.risk.dealt-baseline.risk.dealt)+' · '+T('承受 ','Taken ')+delta(row.risk.taken-baseline.risk.taken)+
          impactDelta('crit',T('暴击率','Crit'))+impactDelta('precision',T('会心率','Perfect')):
          ' · '+T('闪避 ','Evade ')+delta(p.evade-baseline.cell.evade)+'%'}
        · ${T('威胁 ','Threats ')}${delta(p.danger.length-baseline.cell.danger.length)}</div>`:''
      const choices=rank.attacks.map((a,i)=>({i,a})).filter(({i})=>cells.some(c=>c.rows.some(r=>r.foe===target?.id&&r.index===i)))
      const members=ids=>ids.map(id=>s.units.find(v=>v.id===id)).filter(Boolean).map(name).join(' / ')
      const posName=c=>(c.here?T('原地 · ','Here · '):'')+layerName(c)+' '+coords(c)
      const loc=rows.map((r,i)=>option(i,posName(r.cell)+' · '+(target?T('伤害 ','Dmg ')+r.risk.dealt.toFixed(1):T('威胁 ','Threats ')+r.cell.danger.length),r===row)).join('')
      const focus=T('站位','Position')
      const targetText=T('攻击目标','Target')
      const choice=target?`<select data-plan="weapon" aria-label="${T('选择招式','Attack')}">
        ${option(-1,T('按落点选择招式','Best attack per hex'),weapon===-1)}
        ${choices.map(({i,a})=>option(i,L(a.name)+' · '+a.damage+'×'+a.strikes,i===weapon)).join('')}</select>`:''
      const details=target?`<div class="plan-opponent">${portrait(target)}<div><b>${name(target)}</b>
        <small>${L(M.roles[M.formation(target)])} · HP ${target.hp} · ${layerName(target)}</small></div></div>
        <div class="plan-versus"><b>${L(row.odds.attacker.name)} · ${row.odds.attacker.damage}×${row.odds.attacker.strikes} · ${row.odds.attacker.chance}%</b>
        <span>${row.odds.defender?T('反击','Counter')+' '+row.odds.defender.damage+'×'+row.odds.defender.strikes:T('无法反击','No counter')}</span></div>
        ${M.exchangeSummary(ui,{...u,gear:p.gear},target,row.odds,row.risk)}
        ${M.modifiers(ui,u,target,row.odds.attacker)}
        ${row.odds.defender?`<details class="plan-return"><summary>${T('查看反击修正','Counter modifiers')}</summary>${M.modifiers(ui,target,u,row.odds.defender)}</details>`:''}`:
        holding(ui,u,p)+`<div class="plan-protection">${p.protectedIds.length?T('为后排挡箭','Screening')+' · '+members(p.protectedIds):
          T('让卫队或重甲站在射手和后排之间，紧贴后排。侧移一格就有可能失去掩护。','Keep line or armored troops adjacent to allies and between them and archers. A single step can open a shot.')}</div>`
      const labels=`<div class="plan-legend"><span>${T('▼ 我军原位','▼ Origin')}</span><span>${T('◆ 已选','◆ Selected')}</span><span>${T('● 敌方','● Enemy')}</span></div>`
      box('formation',T('战术推演','Plan positions'),`
        <div class="plan-controls"><div class="plan-actor">${portrait(u)}<div><b>${L(rank.name)}</b><small>${L(M.roles[M.formation(u)])} · HP ${u.hp} · ${icon('move')} ${u.mp}</small></div></div>
          <select data-plan="target" aria-label="${targetText}">${option(0,T('防守 · 威胁范围','Defense · Threats'),!target)}${targets.map(v=>option(v.id,name(v),v===target)).join('')}</select>
          ${choice}</div>
        ${s.fog?`<p class="plan-note">${T('仅推演已探索的路线和已发现的敌军。迷雾中可能还有伏兵。','Only explored routes and spotted enemies are shown. Unseen troops may ambush you.')}</p>`:
          !targets.length?`<p class="plan-note">${T('移动后仍无可普攻的敌军。先看哪些落点会受到威胁。','No enemy in normal attack range after moving. Check exposure before advancing.')}</p>`:''}
        <div class="plan-layout"><div class="plan-chart">
          <div class="plan-caption">${target?T('选数字格比较预计伤害','Tap a number to compare estimated damage'):T('选数字格查看能攻到这里的敌军数','Tap a number to see how many enemies can reach that hex')}</div>
          ${diagram(ui,u,cells,rows,row,target)}${labels}
          <div class="plan-switch"><button data-shift="-1" aria-label="${T('上一格','Previous hex')}">‹ <span>${T('上一格','Previous')}</span></button>
          <select data-plan="cell" aria-label="${focus}">${loc}</select>
          <button data-shift="1" aria-label="${T('下一格','Next hex')}"><span>${T('下一格','Next')}</span> ›</button></div></div>
          <div class="plan-results"><div class="plan-line"><b>${posName(p)}</b><span>${icon('move')} ${p.cost}　${icon('shield')} ${p.evade}%</span></div>
            ${p.hp!==u.hp?`<div class="first-strike">${T('到达后','On arrival')} HP ${u.hp} → ${p.hp}</div>`:''}
            ${details}
            ${target?holding(ui,u,p):''}
            <div class="plan-danger${p.danger.length?' hot':''}">${icon('target')} ${T('威胁','Threats')} ${p.danger.length}${p.danger.length?' · '+members(p.danger):''}</div>
            ${target&&p.protectedIds.length?`<div class="plan-protection">${T('为后排挡箭','Screening')} · ${members(p.protectedIds)}</div>`:''}
            ${compare}
            <button class="plan-pin" data-pin aria-pressed="${!!baseline}">${baseline?T('取消对比','Clear comparison'):T('固定此方案作对比','Pin for comparison')}</button>
            ${pinned?`<small>${T('选择另一格或招式查看差值','Select a different hex or attack.')}</small>`:''}
          </div></div>
        <p class="plan-note">${T('威胁按敌军满移动后普攻估算，假设其余部队不动，不含传送、技能与中立守护者。移动后仍需手动攻击。','Threats count full-move normal attacks with other troops stationary. Portals, skills and neutral guards are excluded. Attack separately after moving.')}</p>
        ${M.tacticsGuide(ui)}
        <div class="row plan-actions">${btn('close',T('返回','Back'))}
          <button class="btn gold" data-place ${p.here&&!target?'disabled':''}>${p.here?(target?T('交战预测','Combat preview'):T('原地','Here')):T('移动至 ','Move to ')+coords(p)}</button></div>`)
      const control=k=>dialog.querySelector('[data-plan="'+k+'"]')
      control('target').onchange=e=>{target=targets.find(v=>v.id===+e.target.value);weapon=-1;baseline=null;draw()}
      if(target)control('weapon').onchange=e=>{weapon=+e.target.value;draw(key(p))}
      control('cell').onchange=e=>draw(key(rows[+e.target.value].cell))
      ui.bind(e=>{
        const cell=e.target.closest('[data-cell]'),shift=e.target.closest('[data-shift]')
        if(e.target.closest('[data-pin]')){
          baseline=baseline?null:row
          draw(key(p))
        }else if(cell||shift){
          const i=cell?+cell.dataset.cell:(rows.indexOf(row)+rows.length+Number(shift.dataset.shift))%rows.length
          draw(key(rows[i].cell))
        }else if(e.target.closest('[data-place]')){
          if(p.here&&target)return ui.combat(target,row.index)
          if(!p.here)ui.enterSite({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z})
        }
      })
    }
    draw()
    dialog.scrollTop=0
  }
  M.showFormation=showFormation
})()
