import {page} from './report-mistvale-v131.mjs'
import {dir} from './mistvale-v134-runtime.mjs'
import {src,rows,sha,output} from './mistvale-parallel.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import assert from 'node:assert/strict'
const get=k=>new URL(k,dir)
const audit=JSON.parse(src(get('release.json')))
const a=audit.war
const [current,baseline]=['ember/war','war/v133'].map(k=>{
  const url=get(k+'.jsonl')
  assert.equal(sha(src(url)),audit.files[k]??JSON.parse(src(get(k+'.json'))).sha)
  return rows(url)
})
assert.deepEqual(a.report,evaluate(current))
assert.deepEqual(a.base,evaluate(baseline))
assert.deepEqual(a.vs133.paired,paired(current,baseline))
const args={digest:audit.digest,controller:'V13.1',split:'test',sha256:audit.files['ember/war']}
const views={summary:{...args,report:a.report}},previous={summary:a.base}
for(const [pool,n] of Object.entries({duel:2,three:3,four:4})){
  const report=evaluate(current.filter(t=>t.config.sides===n))
  views[pool]={...args,pool,count:report.all.maps,report}
  previous[pool]=evaluate(baseline.filter(t=>t.config.sides===n))
}
const original=page(views,{current:args.sha256,split:'test',previous,report:a.vs133.paired})
const i=original.indexOf('<script>')
assert.ok(i>0)
const report=original.slice(0,i)+original.slice(i)
  .replaceAll('V13.1','V13.4').replaceAll('V13.0','V13.3')
  .replace('操作与交易各限一次的地图均为全迷雾，无法单独判断两项限制的影响。','每回合只能操作一次的地图也包含局部迷雾和无雾场景。')
  .replace('All 1/1 maps use full fog, so these effects cannot be separated.','The 1/1 group also includes clear and partial-fog games.')
function detail(head,retro,old,examples,extra,forge){
  const el=id=>document.getElementById(id),fmt=n=>n.toFixed(1)+'%'
  const t=(a,b)=>document.documentElement.lang==='en'?b:a
  let group='all',trial='head'
  function equipment(){
    const data=forge[trial],rival=['war','transfer'].includes(trial)?'V12.4':'V13.1'
    const names={head:t('直战复核','Direct'),war:t('跨版复核','Transfer'),replay:t('旧图','Replay'),
      confirm:t('新图 A','New A'),transfer:t('新图 B','New B')}
    const groups={all:t('总体','All'),duel:t('双人','Duels'),three:t('三方','3-way'),four:t('四方','4-way')}
    el('forgeTitle').textContent=t('发布版与首轮模型 · 赤焰徽印','Release vs first pass · Ember seals')
    el('forgeInfo').textContent=t('优先让前线射手获得可回收的装备。前三组复用首轮对局，比较同一席位的两种补给策略。最后两组另选地图，只测装备方案，比较对手的同席胜率。','Prioritize reusable equipment for the firing line. The first three panels compare supplies on the original seats. The last two test the equipment plan alone against matched opponents on new maps.')
    el('variants').innerHTML=Object.entries(names).map(([k,v])=>'<button value="'+k+'" aria-pressed="'+(trial===k)+'">'+v+'</button>').join('')
    el('rival').textContent=t('对手 ','Opponent ')+rival+' · '+data.report.all.maps+t(' 张地图',' maps')
    el('forgeStats').innerHTML=Object.entries(groups).map(([k,label])=>{
      const v=data.report[k],b=data.baseline?.paired[k]
      const ref=b?t('首轮 ','Initial ')+b.previousWins+'/'+v.games:rival+t(' 同席 ',' matched ')+fmt(v.matchedRate)
      return '<div><b class="gold">'+label+' · '+v.wins+'/'+v.games+'</b><br>'+ref+'<br><small>'+t('装备方案超时 ','Equipment timeouts ')+v.timeouts+'</small></div>'
    }).join('')
  }
  let sample=0
  function review(){
    const data=examples[sample],range=el('round134')
    const round=Number(range.value)
    el('roundTitle').textContent=t('第 '+round+' 回合','Round '+round)
    const fmtTurn=(v,label)=>{
      const f=v.frames.find(x=>x.round===round)
      if(!f)return '<b>'+label+'</b> · '+t('已结束','Finished')
      const aim=f.shots.map(x=>t('席位 ','Seat ')+(x.seat+1)+' · HP '+x.hp)
      const info=aim.length?aim.join(' → '):t('本轮未攻击敌方领主','No attacks on an enemy lord')
      return '<b>'+label+'</b> · '+t('我方 ','Our army ')+f.units+t(' 人 · 总生命 ',' units · HP ')+f.hp+
        '<br>'+t('普攻领主 / 其他部队 ','Attacks on lords / troops ')+f.shots.length+' / '+f.other+'<br>'+info
    }
    el('oldTurn').innerHTML=fmtTurn(data.prior,'V13.3')
    el('coreTurn').innerHTML=fmtTurn(data.core,t('首轮模型','First pass'))
    el('newTurn').innerHTML=fmtTurn(data.now,t('V13.4 发布版','V13.4 release'))
    for(const b of el('examples').querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.value)===sample))
    const bar=(game,label,color)=>{
      const max=Math.max(1,...[...data.prior.frames,...data.core.frames,...data.now.frames].map(f=>f.shots.length))
      return '<div style="margin-top:10px">'+label+' · '+game.frames.reduce((sum,f)=>sum+f.shots.length,0)+t(' 次',' attacks')+
        '</div><div style="display:flex;align-items:end;gap:1px;height:42px;border-bottom:1px solid var(--line)">'+
        Array.from({length:Number(range.max)},(_,i)=>{
          const n=game.frames[i]?.shots.length
          return '<span style="flex:1;height:'+((n??0)/max*38+2)+'px;background:'+(i+1===round?'#fff':n?color:n===0?'#476170':'transparent')+'"></span>'
        }).join('')+'</div>'
    }
    el('timelines').innerHTML=bar(data.prior,'V13.3','var(--blue)')+bar(data.core,t('首轮模型','First pass'),'var(--mint)')+bar(data.now,'V13.4','var(--gold)')
    el('traceId').textContent=t('地图 ','Seed ')+data.seed+t(' · 席位 ',' · Seat ')+(data.seat+1)
    el('after').textContent=sample===0?
      t('V13.3 在第 55 回合超时。首轮模型第 40 回合获胜。发布版只用六次对领主的普通攻击，全部由携带赤焰徽印的部队发动，第 27 回合获胜。','V13.3 timed out in round 55. The first pass won in round 40. The release won in round 27 with six attacks on lords, all by units carrying ember seals.'):
      sample===1?t('首轮模型剩余总生命领先到 587 对 58，仍然超时。发布版在第 36 回合开始攻击敌方领主，第 46 回合获胜。','The first pass led 587 to 58 in HP but timed out. The release began attacking lords in round 36 and won in round 46.'):
      t('发布版发起 24 次对领主的普通攻击，终局总生命仍有 702 对 66。敌方领主剩余 31 点生命，第 63 回合超时。','The release attacked lords 24 times and led 702 to 66 in total HP. An opposing lord survived with 31 HP at the round 63 deadline.')
  }
  function choose(k){
    sample=k
    const range=el('round134')
    range.max=String(examples[k].prior.frames.length)
    range.value=String(examples[k].now.frames.findLast(f=>f.shots.length).round)
    review()
  }
  function draw(){
    const labels={all:t('全部','All'),duel:t('双人','Duels'),three:t('三方','3-way'),four:t('四方','4-way'),
      race4:t('海族','Tidekin'),race1:t('亡灵','Undead'),one:t('限一次','1/1 cap'),fog:t('全迷雾','Full fog')}
    const text=(id,a,b)=>el(id).textContent=t(a,b)
    const side=document.querySelector('#sides [aria-pressed=true]').value
    const p=old[side==='summary'?'all':side]
    text('original','同一组对战 V12.4 的地图上，V13.1 赢了 '+p.previousWins+'/'+p.games+' 局，V13.4 赢了 '+p.wins+' 局。',
      'On the same maps against V12.4, V13.1 won '+p.previousWins+'/'+p.games+' and V13.4 won '+p.wins+'.')
    text('headTitle','新地图直接交手 · V13.4 对 V13.1','New maps · V13.4 vs V13.1')
    text('how','另外抽取 '+head.report.all.maps+' 张地图。每局由 V13.4 指挥一方，其他各方均由 V13.1 指挥。同图轮换所有座位。下列筛选只影响本栏。','A separate '+head.report.all.maps+' maps rotate one V13.4 seat against V13.1 in every other seat. The filters below apply only to this section.')
    el('filters').innerHTML=Object.entries(labels).map(([key,value])=>'<button value="'+key+'" aria-pressed="'+(key===group)+'">'+value+'</button>').join('')
    const v=head.report[group],b=head.base[group]
    const card=(label,metric,caption)=>'<div><dt>'+label+'</dt><dd><strong>'+metric+'</strong><small>'+caption+'</small></dd></div>'
    const interval=v.gapCI?v.gapCI.join(' ~ '):t('样本不足或无变异','Sparse or constant')
    el('direct').innerHTML=card('V13.4',fmt(v.rate),v.wins+'/'+v.games+t(' 胜',' wins'))+
      card(t('V13.1 同席','Matched V13.1'),fmt(v.matchedRate),v.rivalWins+'/'+v.rivalSeats+t(' 席次',' entries'))+
      card(t('差值 · 百分点','Gap · pp'),(v.gapPP>0?'+':'')+v.gapPP.toFixed(1),'95% ['+interval+']')
    text('directNote','V13.3 另打同一组对局，赢了 '+b.wins+' 局。换成 V13.4 后超时从 '+b.timeouts+' 局变为 '+v.timeouts+' 局。对手胜率按同一座位加权，混战时可能与总席次胜率不同。区间跨零时还无法确认谁更强。','V13.3 won '+b.wins+' on the same jobs. Timeouts changed from '+b.timeouts+' to '+v.timeouts+'. The opponent rate weights matching seats, which can differ from the raw share of entries. Intervals crossing zero do not establish superiority.')
    const ctrl=head.control[group]
    text('control','若所有人均由 V13.1 指挥，相同座位能赢 '+ctrl.previousWins+'/'+ctrl.games+' 局。将该座位换成 V13.4，多赢 '+ctrl.gained+' 局，丢掉 '+ctrl.lost+' 局。','With V13.1 in every seat, these positions won '+ctrl.previousWins+'/'+ctrl.games+'. Swapping in V13.4 gained '+ctrl.gained+' wins and gave up '+ctrl.lost+'.')
    text('why','原图复测 · 150 局超时的去向','Historical replay · 150 previous timeouts')
    text('extra','另一批 '+extra.maps+' 张换位验证图中，V13.4 取得 '+extra.wins+'/'+extra.games+' 胜，超时 '+extra.timeouts+' 局，V13.1 同席胜率 '+fmt(extra.matchedRate)+'。这批新图用于独立确认发布版，单独列出。','Across another '+extra.maps+' independent confirmation maps, V13.4 won '+extra.wins+'/'+extra.games+' with '+extra.timeouts+' timeouts. The matched V13.1 rate was '+fmt(extra.matchedRate)+'. These games are reported separately.')
    text('exHeading','同图逐回合对照','Round-by-round comparison')
    text('exWin','提前取胜','Earlier win')
    text('exGear','装备破局','Gear advantage')
    text('exDraw','优势未兑现','Unfinished lead')
    text('axis','每根柱表示该回合对敌方领主发起的普通攻击次数。拖动滑块查看三个版本同一回合的部队总生命及每次攻击前的目标生命。一次出手可有多击，也可能全部落空。','Bars count basic attacks targeting enemy lords. Drag the slider for starting army HP and target HP before each attack. One attack can include several strikes or miss entirely.')
    review()
    equipment()
    const r=retro.timeouts,f=retro.lead
    el('retro').innerHTML=card(t('转为胜利','Won'),r.wins,r.wins+'/'+r.games)+card(t('对手获胜','Rival won'),r.losses,r.losses+'/'+r.games)+card(t('仍然超时','Still timed out'),r.timeouts,r.timeouts+'/'+r.games)
    text('trace','原来剩余总生命最高或并列最高的 '+f.games+' 局中，现有 '+f.wins+' 胜、'+f.losses+' 负、'+f.timeouts+' 局超时。原图共 '+retro.report.all.games+' 局，胜场从 '+retro.base.all.wins+' 变为 '+retro.report.all.wins+'，另产生 '+(retro.totalTimeouts-r.timeouts)+' 局新超时。','Among '+f.games+' former timeouts tied for or leading in remaining HP, V13.4 won '+f.wins+', lost '+f.losses+' and timed out in '+f.timeouts+'. Across all '+retro.report.all.games+' replay games, wins changed from '+retro.base.all.wins+' to '+retro.report.all.wins+', with '+(retro.totalTimeouts-r.timeouts)+' new timeouts.')
    text('ablation','这批旧图只用来复盘。终局总生命包含迷雾外的信息，仅用于赛后统计。对战时只看己方视野，先判断是否有足够的部队能同时出手，再决定是否集结、补给或进攻。','Historical maps serve as regression checks. Final HP includes hidden units and is used only after play. The controller estimates how many units can attack together using visible information before committing supplies or troops.')
  }
  el('filters').addEventListener('click',e=>{if(e.target.tagName==='BUTTON'){group=e.target.value;draw()}})
  el('examples').addEventListener('click',e=>{if(e.target.tagName==='BUTTON')choose(+e.target.value)})
  el('variants').addEventListener('click',e=>{if(e.target.tagName==='BUTTON'){trial=e.target.value;equipment()}})
  el('round134').addEventListener('input',review)
  choose(0)
  for(const id of ['sides','language'])el(id).addEventListener('click',draw)
  draw()
}
const panel='<div class="line"><h2 id="headTitle"></h2></div><section class="panel"><p id="how"></p>'+
  '<nav id="filters" style="grid-template-columns:repeat(auto-fit,minmax(95px,1fr));margin:16px 0"></nav>'+
  '<dl class="summary" id="direct" aria-live="polite"></dl><p id="control" style="margin-top:12px"></p><p class="note" id="directNote" style="margin-top:12px"></p></section>'+
  '<p id="extra" class="note" style="margin-top:10px"></p>'+
  '<div class="line"><h2 id="why"></h2></div><section class="panel"><dl class="summary" id="retro"></dl><p id="trace" style="margin:14px 0"></p><p class="note" id="ablation"></p></section>'+
  '<div class="line"><h2 id="exHeading"></h2><small id="traceId"></small></div><section class="panel">'+
  '<nav id="examples" style="grid-template-columns:repeat(auto-fit,minmax(108px,1fr))"><button id="exWin" value="0"></button><button id="exGear" value="1"></button><button id="exDraw" value="2"></button></nav>'+
  '<p id="after" style="margin:12px 0"></p><p id="axis" class="note"></p><div id="timelines" aria-hidden="true"></div>'+
  '<label for="round134" id="roundTitle" style="display:block;margin-top:12px"></label>'+
  '<input style="width:100%;margin:0;accent-color:var(--gold);height:36px" type="range" min="1" id="round134">'+
  '<div style="display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));overflow-wrap:anywhere" aria-live="polite"><p id="oldTurn" class="blue"></p><p id="coreTurn" style="color:var(--mint)"></p><p id="newTurn" class="gold"></p></div></section>'
const extraPanel='<div class="line"><h2 id="forgeTitle"></h2><small id="rival"></small></div><section class="panel">'+
  '<p id="forgeInfo"></p><nav id="variants" style="grid-template-columns:repeat(auto-fit,minmax(100px,1fr));margin:16px 0"></nav>'+
  '<div id="forgeStats" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px" aria-live="polite"></div></section>'
assert.ok(report.includes('</main>')&&report.includes('V13.4 × V12.4'))
const examples=JSON.parse(src(get('diagnosis/examples.json')))
const forge=JSON.parse(src(get('ember/audit.json')))
assert.equal(forge.base,JSON.parse(src(get('audit.json'))).digest)
const params=[{report:audit.head.report,base:audit.head.base,control:audit.head.control.paired},audit.replay,a.vs131.paired,examples,forge.confirm.report.all,forge]
const html=report.replace('<p id="pairNote"','<p id="original" class="note" style="margin-top:12px"></p><p id="pairNote"')
  .replace('</main>',panel+extraPanel+'</main>').replace('</body>',()=>'<script>('+detail.toString().replaceAll('\r\n','\n')+')(...'+JSON.stringify(params)+')</script>\n</body>')
output(new URL('../release/Mistvale-V13.4.html',import.meta.url),html)
console.log('Mistvale-V13.4.html',sha(html))
