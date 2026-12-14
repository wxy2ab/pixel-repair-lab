// Charter editor. This draws a low-cost strategic preview of the very map
// the game will use, without preparing full-resolution terrain for every seed.
;(() => {
  const M=globalThis.MV
  const modes=['war','puzzle','city','mixed']
  const randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
  const label=(T,mode)=>T(['战略','解谜','经营','混合'],['War','Puzzles','City','Mixed'])[modes.indexOf(mode)]
  const chapterMap=(config,chapter)=>M.mapOf({config,chapter})
  const campNames=T=>[T('无营地','No camp'),T('随机族群','Random clan'),...M.neutralClans.map(c=>T(c.name.zh,c.name.en))]
  const campOrders=T=>T(['仅反击','我方领主进入 4 格内','第 3 回合起追击敌方领主','集齐两片后袭击我方领主','护送途中袭击护送者'],
    ['Retaliate only','Our lord within 4 hexes','Rival lord from turn 3','Our lord after 2 pieces','Escort carrier'])
  function sketch(canvas,map,z,wards=[]){
    const c=canvas.getContext('2d'), grid=map.layers[z]
    const fog=M.fogMap?.(M.fogPreview?.(map),z)
    const {w,h}=grid, r=Math.min(canvas.width/(w*1.5+.5),canvas.height/((h+.5)*1.732))
    const ox=(canvas.width-(w-1)*1.5*r)/2, oy=(canvas.height-(h-.5)*1.732*r)/2
    c.setTransform(r,0,0,r,ox,oy)
    const pos=p=>[p.x*1.5,(p.y+(p.x%2)*.5)*1.732]
    const palette=[
      ['#789455','#285c42','#bf9958','#40543d','#3583a0','#bda371'],
      ['#5d536f','#5b8fb8','#8b65b6','#2b243e','#c95628','#a18ca2'],
      ['#7dba96','#b17067','#eeb964','#536f98','#53bdbb','#eed5a7'],
    ][z]
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      const [x,y]=pos({x:i,y:j})
      const tile=grid.tiles[j][i]
      c.fillStyle=fog?.[i+j*w]?'#233847':tile==='v'?'#fbeebe':palette['.fhmwbrck'.indexOf(tile)]??palette[5]
      c.beginPath()
      for(let n=0;n<6;n++)c.lineTo(x+1.027*Math.cos(Math.PI*n/3),y+1.027*Math.sin(Math.PI*n/3))
      c.closePath();c.fill()
    }
    c.lineWidth=.2;c.strokeStyle='#101e28'
    function symbol(p,color,size,kind='circle'){
      if((p.z??0)!==z||fog?.[p.x+p.y*w])return
      const [x,y]=pos(p)
      c.fillStyle=color
      c.beginPath()
      if(kind==='square')c.rect(x-size,y-size,2*size,2*size)
      else if(kind==='diamond'){c.moveTo(x-size,y);c.lineTo(x,y-size);c.lineTo(x+size,y);c.lineTo(x,y+size);c.closePath()}
      else c.arc(x,y,size,0,7)
      c.stroke();c.fill()
    }
    for(const p of map.economy?.sources??[])symbol(p,'#ffc17e',.42,'square')
    for(const {a,b} of map.portals){symbol(a,'#fffbee',.57,'square');symbol(b,'#fffbee',.57,'square')}
    for(const p of map.puzzles??[])symbol(p,'#f8a2ff',.95,'diamond')
    for(const p of map.docks??[])symbol(p,p.kind==='ship'?'#83eeff':'#ffdc70',.77,'square')
    for(const p of map.sanctums??[])symbol(p,'#8cef91',.9,'diamond')
    for(const e of map.terrainEvents??[])if(e.enter)symbol(e.enter,'#ff8c4c',.87,'diamond')
    for(const p of map.spawns)symbol(p,M.colors[p.side],p.type==='leader'?.95:.42)
    for(const p of wards)symbol(p,'#ffdb46',.84,'diamond')
    map.sites?.forEach((p,i)=>{
      if((p.z??0)!==z||fog?.[p.x+p.y*w])return
      symbol(p,'#ffc55c',1.1)
      const [x,y]=pos(p)
      c.font='bold 1.7px Georgia';c.textAlign='center';c.fillStyle='#4d201c';c.fillText(i+1,x,y+.55)
    })
  }
  function previewRoster({L,T,portrait,icon},config,chapter){
    const access=M.specialistAccess({config,chapter})
    if(!access?.available)return ''
    const specialists=access.types.map(type=>({type,side:0}))
    const clan=M.clans[access.race]
    return `<details class="draft-roster">
      <summary>${T('特色兵种','Specialists')} · ${specialists.map(u=>L(M.stats(u).name)).join(T('、',', '))}</summary>
      <p>${L(clan.trait)} ${L(clan.counter)}</p>
      ${specialists.map(u=>`<div>${portrait(u)}<span><b>${L(M.stats(u).name)} · ${icon('gold')} ${M.stats(u).cost}</b>
        ${L(M.unitTactic(u))}</span></div>`).join('')}
    </details>`
  }
  function setup(ui,launch,config,chapter=0,z=0,error=''){
    const {box,bind,dialog,T,L,icon,btn}=ui
    let draft=config??M.scenario({seed:randomSeed(),guarding:'varied',neutral:'random',frontier:'all',fog:'partial'})
    const c=M.stageConfig(draft,chapter)
    const custom=!!draft.stages?.[chapter]
    const caps={
      actions:T('经营总计','All actions'), build:T('建设与升级','Construction'), train:T('训练','Training'),
      craft:T('制作','Crafting'), trade:T('买卖合计','Trading'), project:T('工程期数','Project stages'),
    }
    const limitSummary=()=>{
      const count=Object.values(c.townLimits??{}).filter(Boolean).length
      return count?T('已设 '+count+' 项','Limits set · '+count):T('不限次数','Unlimited')
    }
    const map=chapterMap(draft,chapter), rules=map.rules, war=M.battle(map)
    const planes=M.realms(map)
    if(!planes.includes(z))z=planes[0]
    const labels=T(['地表','地下','天空'],['Surface','Depths','Sky'])
    const hasCamp=!!c.neutral&&c.neutral!=='off'
    const wards=hasCamp||c.guarding&&c.guarding!=='treasure'?M.createExpedition(draft,chapter).wards:[]
    const camp=wards.find(w=>w.kind==='camp')
    const values={
      difficulty:M.difficultyNames(T),
      fog:T(['无迷雾','局部迷雾','全图迷雾'],['Clear','Partial fog','Full fog']),
      frontier:T([c.world?'仅用自定义':'关闭','全部开启','船坞与飞行坞','中立建筑','地貌事件'],
        [c.world?'Custom only':'Off','All sites','Docks','Domains','Terrain events']),
      size:T(['紧凑','标准','辽阔','巨型 33×25','超巨型 41×31'],['Small','Medium','Large','Huge 33×25','Giant 41×31']),
      richness:T(['稀缺','丰饶','富足'],['Scarce','Normal','Rich']),
      guarding:T(['仅守宝物','混合条件','资源赎买','勇武考验','城建要求'],['Treasure only','Mixed pacts','Tribute','Valor','City rank']),
      neutral:campNames(T),hunt:campOrders(T),
      victory:T(['击败领主','全歼部队'],['Defeat lords','Eliminate all']),
      mixedCity:T(['含建设目标','仅战斗与解谜'],['Include building goal','War + puzzles only']),
      project:T(['不要求','商路或灯塔','万里商路','星辉灯塔'],['None','Choose in play','Trade route','Beacon']),
    }
    const choose=(key,name)=>`<label>${name}<select name="${key}">${key==='fog'&&typeof c.fog==='object'?
      '<option value="-1" selected disabled>'+T('自定义区域','Custom areas')+'</option>':''}${M.scenarioOptions[key].map((v,i)=>
      key==='hunt'&&(v==='carrier'||!war&&v==='rival')?'':
      `<option value="${i}" ${c[key]===v?'selected':''}>${key==='race'?L(M.clans[v].name):values[key]?.[i]??v}</option>`).join('')}</select></label>`
    const ruleText={
      war:T('各方独立行动。保护我方领主，击败所有对手。','Protect your lord and defeat every rival. All armies fight independently.'),
      puzzle:T('没有敌军。寻找机关，推断最终星盘读数。','Explore without rivals. Solve the shrines and deduce the astral combination.'),
      city:T('夺取产地，经营城镇。守住所需数量的建筑并击败对手。','Claim resources and develop your town. Hold enough buildings and defeat all rivals.'),
      mixed:T('派出斥候寻找机关，主力保护领主。所有目标都要完成。','Send scouts to the shrines while your army guards the lord. Complete every objective.'),
    }
    function fits(next){
      if(!next.world&&typeof next.fog!=='object'&&!next.stages?.some(stage=>stage?.world||typeof stage?.fog==='object'))return true
      try{
        for(let i=0;i<next.length;i++)chapterMap(next,i)
        return true
      }catch{
        setup(ui,launch,draft,chapter,z,T('自定义地标或迷雾与地图不符。请检查种子、模式、坐标及事件回合。',
          'Custom sites or fog do not fit this map. Check the seed, mode, coordinates and event rounds.'))
        return false
      }
    }
    const again=(next=draft,i=chapter,layer=z,msg='')=>fits(next)&&setup(ui,launch,next,Math.min(next.length-1,i),layer,msg)
    function edit(field,value){
      const next={...draft,seed:seedInput.valueAsNumber}
      if(field==='length'){
        next.length=value
        if(next.stages)next.stages=Array.from({length:value},(_,i)=>draft.stages[i]??null)
      }else if(custom)next.stages=draft.stages.map((v,i)=>i===chapter?{...v,[field]:value}:v)
      else next[field]=value
      again(next)
    }
    box('generator',T('随机战役','New expedition'),`
      <div class="itinerary">${Array.from({length:c.length},(_,i)=>`<button data-preview="${i}" aria-pressed="${chapter===i}">${i+1} · ${L(chapterMap(draft,i).title)} · ${label(T,M.stageConfig(draft,i).mode)} · ${values.difficulty[M.stageConfig(draft,i).difficulty]}${draft.stages?.[i]?' ✦':''}</button>`).join('')}</div>
      <div class="scope">
        <b>${custom?T('单独配置第 '+(chapter+1)+' 章','Editing chapter '+(chapter+1)):T('通用配置','Shared settings')}</b>
        <button data-gen="scope">${custom?T('沿用通用配置','Revert to shared'):T('单独配置本章','Customize chapter')}</button>
        <button data-gen="tour">${T('四章示例','Four-chapter tour')}</button>
      </div>
      <div class="kinds">${modes.map((m,i)=>`<button class="landscape realm${[1,3,2,0][i]}" data-mode="${m}" aria-pressed="${m===c.mode}"><b>${label(T,m)}</b></button>`).join('')}</div>
      <p class="rule-line">${ruleText[c.mode]}</p>
      <div class="config-grid">
        <div class="settings">
          <div class="seedrow"><label>${T('地图种子','World seed')}<input name="seed" type="number" min="0" max="4294967295" step="1" value="${c.seed}"></label>
          <button class="btn" data-gen="dice" title="${T('换个种子','Reroll seed')}">${icon('dice')}${T('换一张','Reroll')}</button></div>
          ${choose('length',T('章节数','Chapters'))}${choose('size',T('地图大小','Map size'))}
          ${choose('difficulty',T('难度','Difficulty'))}${choose('race',T('起始盟族','Starting allies'))}
          ${war?previewRoster(ui,draft,chapter):''}
          ${choose('guarding',T('中立守护','Guardians'))}
          ${choose('neutral',T('中立营地','Neutral camp'))}
          ${hasCamp?choose('hunt',T('营地任务','Camp orders')):''}
          ${choose('frontier',c.world?T('补充随机地标','Extra sites'):T('战场地标','Field sites'))}
          ${choose('fog',T('探索迷雾','Exploration'))}
          ${war?choose('sides',T('阵营数','Armies'))+choose('victory',T('战斗目标','Combat goal')):''}
          ${war?choose('richness',T('资源丰度','Resources')):''}
          ${rules.city?choose('buildings',T('建筑目标','Buildings')):''}
          ${rules.puzzle?choose('puzzles',T('前置机关数','Shrines needed')):''}
          ${c.mode==='mixed'?choose('mixedCity',T('混合规则','Extra objective')):''}
          ${rules.city?choose('project',T('三期工程','Town project')):''}
          ${war?`<details class="town-limits">
            <summary>${T('每回合经营上限','Town limits per turn')}<span>${limitSummary()}</span></summary>
            <div class="limit-fields">${Object.entries(caps).map(([key,name])=>
              `<label>${name}<input type="number" inputmode="numeric" min="0" max="999" step="1" data-limit="${key}"
                  placeholder="${T('不限','Unlimited')}" value="${c.townLimits?.[key]||''}"></label>`).join('')}</div>
            <small>${T('每个阵营单独计数，留空或填 0 表示不限。主城升级计入建设，推进一期工程计一次经营。','Each army has its own limits. Leave blank or enter 0 for unlimited. Capital upgrades count as construction. Each project stage is one action.')}</small>
          </details>`:''}
        </div>
        <div class="map-preview">
          <div class="preview-meta"><b>${chapter+1} · ${L(map.title)}</b><small>${map.w} × ${map.h}</small></div>
          <canvas id="draftmap" width="576" height="${c.size>=3?Math.ceil(576*(map.h+.5)*1.732/(map.w*1.5+.5)):348}"></canvas>
          ${map.fog?`<small class="field-legend">${T('深蓝区域待探索 · 走过后永久点亮','Dark blue areas stay revealed after exploration')}</small>`:''}
          ${map.docks?.length||map.sanctums?.length||map.terrainEvents?.length?
            `<small class="field-legend">${T('■ 双坞 ','■ Docks ')}${map.docks.length} · ${T('◆ 中立建筑 ','◆ Landmarks ')}${map.sanctums.length} · ${T('地貌事件 ','Events ')}${map.terrainEvents.length}</small>`:''}
          ${planes.length>1?`<div class="layerpick">${planes.map(i=>`<button data-realm="${i}" aria-pressed="${z===i}">${labels[i]}</button>`).join('')}</div>`:''}
          <small>${T('● 部队　','● Units　')}${map.portals.length?T('□ 通道　','□ Gates　'):''}${rules.puzzle?T('◆ 机关　','◆ Shrines　'):''}${war?T('▪ 产地','▪ Deposits'):''}</small>
          ${wards.some(w=>w!==camp)?`<small style="display:block;color:#ffda80">${T('◆ 额外守护 ','◆ Extra guards ')}${wards.length-Number(!!camp)}${war?T(' · 村庄、碎片与物资',' · Village, fragment and supplies'):T(' · 仅需金币和满生命',' · Gold and full HP')}</small>`:''}
          ${camp?`<small class="field-legend">${L(M.neutralClan(camp).name)} · ${L(M.creatures[camp.type].name)} · ${camp.order?T('只追击指定目标或袭击者，离营最多 4 格','Targets and attackers only, within 4 hexes of camp'):T('保持中立，仅追击袭击者','Peaceful unless attacked')}</small>`:''}
          <div class="challenge-facts">${M.difficultySummary(ui,map,c.difficulty)}</div>
          <p>${L(map.goal)}</p>
        </div>
      </div>
      <div role="status" id="config-note">${error||T('种子和章节数整条路线共用。带 ✦ 的章节单独配置。远征使用独立存档。','Seed and length apply to the entire route. ✦ marks custom chapters. Expedition progress saves separately.')}</div>
      <div class="row"><button class="btn" data-gen="read">${icon('load')}${T('读配置','Import')}</button>
      <button class="btn" data-gen="write">${icon('save')}${T('存配置','Export')}</button>
      ${btn('embark',T('开启战役','Embark')+icon('end'),'gold')}</div>`)
    sketch(dialog.querySelector('#draftmap'),map,z,wards)
    const track=dialog.querySelector('.itinerary'),currentTab=track.querySelector('[aria-pressed=true]')
    track.scrollLeft=currentTab.offsetLeft-track.offsetLeft-(track.clientWidth-currentTab.offsetWidth)/2
    const seedInput=dialog.querySelector('[name=seed]')
    const limitsPanel=dialog.querySelector('.town-limits')
    if(limitsPanel)limitsPanel.ontoggle=()=>{
      if(limitsPanel.open)limitsPanel.scrollIntoView({block:'nearest'})
    }
    const limitInputs=[...dialog.querySelectorAll('[data-limit]')]
    for(const field of limitInputs)field.oninput=()=>{
      if(limitInputs.some(el=>!el.checkValidity()))return
      const townLimits=Object.fromEntries(limitInputs.filter(el=>el.valueAsNumber>0)
        .map(el=>[el.dataset.limit,el.valueAsNumber]))
      // Keep a chapter's empty override when clearing a shared limit.
      c.townLimits=townLimits
      draft=custom?{...draft,stages:draft.stages.map((v,i)=>i===chapter?{...v,townLimits}:v)}:{...draft,townLimits}
      limitsPanel.querySelector('summary span').textContent=limitSummary()
    }
    function validate(){
      if(!seedInput.value||!seedInput.checkValidity()){
        dialog.querySelector('#config-note').textContent=T('种子需为 0 到 4294967295 之间的整数。','Use a whole seed from 0 to 4294967295.')
        seedInput.focus()
        return false
      }
      const bad=limitInputs.find(el=>!el.checkValidity())
      if(bad){
        bad.closest('details').open=true
        bad.reportValidity()
        return false
      }
      return true
    }
    for(const sel of dialog.querySelectorAll('select'))sel.onchange=()=>{
      if(validate())edit(sel.name,M.scenarioOptions[sel.name][+sel.value])
    }
    seedInput.onkeydown=e=>{if(e.key==='Enter'&&validate())again({...draft,seed:seedInput.valueAsNumber})}
    seedInput.onblur=e=>{
      if(!e.relatedTarget&&dialog.open&&seedInput.isConnected&&seedInput.valueAsNumber!==draft.seed&&validate())
        again({...draft,seed:seedInput.valueAsNumber})
    }
    const read=document.querySelector('#blueprint')
    read.onchange=async()=>{
      const file=read.files[0];read.value=''
      if(!file)return
      try{
        if(file.size>16384)throw Error()
        const raw=JSON.parse(await file.text())
        if(!Object.hasOwn(raw,'seed')||!Object.hasOwn(raw,'mode')||Object.hasOwn(raw,'book'))throw Error()
        if(dialog.open&&seedInput.isConnected)again(M.scenario(raw),0,0)
      }catch{if(dialog.open&&seedInput.isConnected)again(draft,chapter,z,T('无法读取此配置。请检查字段和数值。','Invalid campaign settings. Check the fields and values.'))}
    }
    bind(e=>{
      const el=e.target.closest('button')
      if(!el||el.dataset.do==='close')return
      e.stopPropagation()
      const d=el.dataset
      if(d.gen==='dice')return again({...draft,seed:randomSeed()})
      if(d.gen==='read')return read.click()
      if(!validate())return
      const current={...draft,seed:seedInput.valueAsNumber}
      if(d.mode)return edit('mode',d.mode)
      if(d.gen==='scope'){
        const {length,seed,...local}=c
        current.stages=Array.from({length},(_,i)=>i===chapter?(custom?null:local):draft.stages?.[i]??null)
        if(current.stages.every(stage=>!stage))delete current.stages
        return again(current)
      }
      if(d.gen==='tour')return again(M.tour(current.seed),0,0)
      if(d.preview!==undefined)return again(current,+d.preview)
      if(d.realm!==undefined)return again(current,chapter,+d.realm)
      if(current.seed!==draft.seed&&!fits(current))return
      if(d.do==='embark')return launch(current)
      if(d.gen==='write'){
        M.downloadJSON('Mistvale-'+current.mode+'-'+current.seed+'.json',JSON.stringify(current,null,2))
      }
    })
  }
  Object.assign(M,{campNames,campOrders})
  M.showGenerator=setup
  M.sketch=sketch
  M.modeLabel=label
})()
