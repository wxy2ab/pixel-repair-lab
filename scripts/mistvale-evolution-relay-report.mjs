// Render only committed panel summaries. No engine, training jobs or external assets.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {arms} from './mistvale-evolution-relay-policy.mjs'
import {distribution} from './mistvale-evolution-relay-stats.mjs'

const groups=['dev','45']
const digest=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex')
const sha=/^[a-f0-9]{64}$/
const experts={
  base:['原始基准','保持原控制器的自然选择，作为每张地图的配对参照。'],
  shared:['共享策略','根据当前可见局面，使用多条训练轨迹归纳出的共用规则。'],
  spearhead:['先锋突击','优先招募高攻击单位，集中兵力向较近的目标推进。'],
  bastion:['稳守反击','偏好高生命和治疗能力，援军充足时再推进，减少高风险交换。'],
  flank:['机动侧翼','偏好高机动和飞行单位，寻找防守较弱的方向转进。'],
  attrition:['集群消耗','兼顾收入与招募成本，集结足够兵力后再出击。'],
  pursuit:['远程追击','偏好射程和机动，优先追击视野中防守薄弱的目标。']
}

// Bind the compact view to the complete archive, including fields not drawn.
// Recompute the paired statistics before projecting only the fields needed by the UI.
function project(group,{config,summary}){
  const {key,actions,report,games}=summary
  assert.equal(config.group,group,'Wrong panel group')
  assert.equal(digest(config),key,'Panel configuration mismatch')
  assert.deepEqual(config.arms,arms)
  assert.deepEqual(arms,Object.keys(experts))
  assert.equal(config.tasks.length,group==='dev'?24:17,'Incomplete panel')
  assert.equal(games.length,config.tasks.length*arms.length,'Incomplete game list')
  assert.equal(actions,games.reduce((sum,g)=>sum+g.actions,0),'Action count mismatch')
  const boards=config.tasks.map(({stage,i,players,seat},k)=>{
    const rows=games.slice(k*arms.length,(k+1)*arms.length)
    const first=rows[0]
    if(group==='dev'){
      assert.ok(stage===0&&i<24&&players===2+i%3&&seat===Math.floor(i/3)%players,'Unexpected dev map')
      assert.equal(first.players,players)
      assert.equal(first.seat,seat)
    }else assert.ok(stage===4||stage===5,'Expected stage 4 or 5')
    assert.ok(Number.isInteger(first.seat)&&first.seat>=0&&first.seat<first.players,'Invalid seat')
    assert.ok(Number.isInteger(first.combat)&&first.combat>=0&&first.combat<=0xffffffff,'Invalid combat state')
    const results=rows.map((r,j)=>{
      assert.equal(r.arm,arms[j],'Unexpected strategy order')
      assert.deepEqual(r.program,{base:r.arm})
      assert.ok(r.stage===stage&&r.i===i&&r.players===first.players&&r.seat===first.seat&&
        r.stream===0&&r.combat===first.combat,'Unpaired map, seat or combat stream')
      assert.match(r.hash,sha)
      assert.match(r.link,sha)
      const {win,timeout,rounds,losses,share,actions}=r
      return {win,timeout,rounds,losses,share,actions}
    })
    return {stage,i,players:first.players,seat:first.seat,results}
  })
  assert.equal(digest(distribution(games)),digest(report),'Paired statistics mismatch')
  const parts={0:report.all,...report.byPlayers}
  const slices=Object.fromEntries(Object.entries(parts).map(([k,{maps,arms:stats,vsBase,coverage}])=>{
    const scores=arms.map(a=>{
      const {wins,defeats,timeouts,winRate,winCI95,exclusiveWins,quantiles}=stats[a]
      const pair=vsBase[a]
      return {wins,defeats,timeouts,winRate,winCI95,exclusiveWins,
        rounds:quantiles.rounds.p50,losses:quantiles.losses.p50,
        pair:pair&&{gained:pair.gained,lost:pair.lost,changed:pair.changed,delta:pair.deltaPP,ci:pair.ci95PP}}
    })
    const {covered,bestWins,beyondBest}=coverage
    return [k,{maps,covered,bestWins,beyondBest,scores}]
  }))
  boards.sort((a,b)=>a.stage-b.stage||a.i-b.i)
  return {hash:digest(summary),boards,slices}
}

function dashboard({experts,panels}){
  const el=id=>document.getElementById(id)
  const pct=v=>(100*v).toFixed(1)+'%'
  const signed=n=>n>0?'+'+n:String(n)
  const pp=v=>signed(Number(v.toFixed(1)))
  const title=b=>(b.stage?'阶段 '+b.stage+' · ':'开发图 ')+'#'+String(b.i).padStart(2,'0')
  const sizes=['全部','','双人','三方','四方']
  const outcome=r=>r.win?'胜':r.timeout?'超时':'负'
  const color=r=>r.win?'won':r.timeout?'late':'lost'
  let group='dev',size=0,selected=1,index=0
  let maps,slice
  function mark(node,on){
    node.setAttribute('aria-pressed',String(on))
  }
  function drawSelection(){
    const score=slice.scores[selected],pair=score.pair
    const exact=score.winCI95.map(pct).join(' 至 ')
    el('expert').textContent=experts[selected][0]
    el('desc').textContent=experts[selected][1]
    el('medians').textContent='回合中位数 '+score.rounds+'　损失中位数 '+score.losses+'　独占胜图 '+score.exclusiveWins+' 张'
    el('uncertainty').textContent='胜率 95% 区间 '+exact+'。'+(pair?
      '相对基准变化 '+pp(pair.delta)+' 个百分点，95% 区间 '+pair.ci.map(pp).join(' 至 ')+' 个百分点。'+
      (pair.ci[0]<=0&&pair.ci[1]>=0?'区间包含零，方向尚不确定。':'')+
      '全席指令有差异的地图 '+pair.changed+'/'+slice.maps+' 张。':'')
    for(const b of el('scores').children)mark(b,+b.dataset.arm===selected)
    for(const cell of el('matrix').querySelectorAll('[data-col]')){
      const active=+cell.dataset.col===selected
      cell.classList.toggle('track',active)
      if(cell.tagName==='BUTTON')mark(cell,active&&+cell.dataset.map===index)
    }
    for(const [j,row] of Array.from(el('matrixRows').children).entries()){
      row.classList.toggle('current',index===j)
      mark(row.querySelector('button'),index===j)
    }
    const b=maps[index]
    el('chooseMap').value=String(index)
    el('counter').textContent=(index+1)+' / '+maps.length
    el('previous').disabled=!index
    el('next').disabled=index===maps.length-1
    el('boardTitle').textContent=title(b)
    el('seat').textContent=sizes[b.players]+' · 第 '+(b.seat+1)+' 席'
    el('details').innerHTML=b.results.map((r,j)=>`<tr class="${selected===j?'current':''}">
      <th scope="row">${experts[j][0]}</th><td><span class="chip ${color(r)}">${outcome(r)}</span></td>
      <td>${r.rounds}</td><td>${r.losses}</td><td>${pct(r.share)}</td><td>${r.actions}</td></tr>`).join('')
  }
  function chooseMap(k,arm=selected){
    if(k<0||k>=maps.length)return
    selected=arm
    index=k
    drawSelection()
    const row=el('matrixRows').children[index],pane=el('mapPane')
    const head=el('matrix').tHead.getBoundingClientRect().bottom
    const box=row.getBoundingClientRect()
    if(box.top<head)pane.scrollTop+=box.top-head
    else if(box.bottom>pane.getBoundingClientRect().bottom)pane.scrollTop+=box.bottom-pane.getBoundingClientRect().bottom
  }
  function draw(){
    const {boards,slices,hash}=panels[group]
    maps=boards.filter(b=>!size||b.players===size)
    slice=slices[size]
    index=0
    for(const b of el('groups').children)mark(b,group===b.dataset.group)
    for(const b of el('sizes').children){
      const k=+b.dataset.n
      mark(b,size===k)
      b.disabled=!slices[k]
      b.textContent=sizes[k]+' '+(slices[k]?.maps??0)
    }
    el('sample').textContent=group==='dev'?
      '此前的 24 张开发图，每图预先固定一个席位。样本小，且已用于开发，不能外推为独立测试胜率。':
      '第 4、5 阶段中，旧搜索截至第 9 轮仍未获胜的 17 张训练图。按历史败局筛选，不能外推为随机地图胜率。'
    el('sample').classList.toggle('bias',group!=='dev')
    el('source').textContent=hash
    const {covered,bestWins,beyondBest,scores}=slice,n=maps.length
    const leaders=experts.filter((_,j)=>scores[j].wins===bestWins)
    const bestLabel=bestWins===0?'本组暂无获胜策略':leaders.length===1?leaders[0][0]:leaders.length+' 种策略并列'
    el('summary').innerHTML=[
      ['入选地图',n,'张',n*experts.length+' 局 · 每图等权'],
      ['基准获胜',scores[0].wins,'/ '+n+' 张',pct(scores[0].winRate)+' 胜率'],
      ['单一策略最多获胜',bestWins,'/ '+n+' 张',bestLabel],
      ['至少一种策略获胜',covered,'/ '+n+' 张','比最佳单一策略多覆盖 '+beyondBest+' 张']
    ].map(([label,value,unit,sub])=>`<div>${label}<strong>${value} <small>${unit}</small></strong><span>${sub}</span></div>`).join('')
    el('scores').innerHTML=scores.map((s,j)=>{
      const pair=s.pair
      return `<button class="line" data-arm="${j}"><strong>${experts[j][0]}</strong>
        <span class="bar" aria-hidden="true"><i style="flex:${s.wins}"></i><i style="flex:${s.defeats}"></i><i style="flex:${s.timeouts}"></i></span>
        <span class="numbers" aria-label="${s.wins}胜 ${s.defeats}负 ${s.timeouts}超时">${s.wins} / ${s.defeats} / ${s.timeouts}</span>
        <b>${pct(s.winRate)}</b><span class="up">${pair?signed(pair.gained):'—'}</span>
        <span class="down">${pair?pair.lost?'−'+pair.lost:'0':'—'}</span><b>${pair?signed(pair.gained-pair.lost):'—'}</b></button>`
    }).join('')
    el('chooseMap').innerHTML=maps.map((b,j)=>`<option value="${j}">${title(b)} · ${sizes[b.players]}</option>`).join('')
    el('matrixRows').innerHTML=maps.map((b,i)=>`<tr><th scope="row">
      <button data-map="${i}">${title(b)} <small>${sizes[b.players]}</small></button></th>${b.results.map((r,j)=>{
      const text=title(b)+' · '+experts[j][0]+' · '+outcome(r)+' · '+r.rounds+' 回合 · 损失 '+r.losses
      return `<td><button class="chip ${color(r)}" title="${text}" aria-label="${text}" data-map="${i}" data-col="${j}">${outcome(r)}</button></td>`
    }).join('')}</tr>`).join('')
    el('mapPane').scrollTop=0
    drawSelection()
  }
  el('columns').innerHTML='<th scope="col">地图编号</th>'+experts.map(([name],j)=>
    `<th scope="col" data-col="${j}">${name.slice(0,2)}<br>${name.slice(2)}</th>`).join('')
  el('groups').onclick=e=>{
    if(!e.target.dataset.group)return
    group=e.target.dataset.group
    size=0
    draw()
  }
  el('sizes').onclick=e=>{
    if(!e.target.dataset.n||e.target.disabled)return
    size=+e.target.dataset.n
    draw()
  }
  el('scores').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    selected=+b.dataset.arm
    drawSelection()
  }
  el('matrixRows').onclick=e=>{
    const b=e.target.closest('button')
    if(b)chooseMap(+b.dataset.map,Number(b.dataset.col??selected))
  }
  el('chooseMap').onchange=e=>chooseMap(+e.target.value)
  el('previous').onclick=()=>chooseMap(index-1)
  el('next').onclick=()=>chooseMap(index+1)
  draw()
}

const style=`
:root{--ink:#173640;--mute:#526871;--line:#d9e2e3;--pine:#075958;--fresh:#138776;--paper:#f3f6f6;--tint:#e9f6f2;--loss:#9aaebe;--time:#e8a843}
*{box-sizing:border-box}
body{margin:0;color:var(--ink);background:var(--paper);font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main,header>div{width:min(1230px,94%);margin:auto}
header{background:#103840;color:white;isolation:isolate;position:relative;overflow:hidden}
header>div{padding:25px 0 30px}
header svg{position:absolute;right:0;bottom:0;height:100%;z-index:-1}
h1,h2,h3,p{margin:0}
h1{font-size:29px;line-height:1.25;letter-spacing:.05em;margin:7px 0}
h2{font-size:18px}
h3{font-size:16px}
header span{letter-spacing:.17em;color:#95dfc9;font-weight:650;font-size:12px}
header p{color:#d4edec;font-size:13px;text-wrap:balance}
button,select{cursor:pointer;background:transparent;color:inherit;font:inherit;border:none;padding:0}
button:disabled{opacity:.42;cursor:default}
:focus-visible{outline:3px solid #cd7720;outline-offset:-2px}
button:not([disabled]):hover,select:hover{background-color:#dcefeb;color:#103946}
nav,.row,.legend,.pick{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.row,nav{justify-content:space-between}
nav{padding:19px 0 12px}
.segment{display:flex;width:max-content;background:white;border:1px solid var(--line);padding:3px;border-radius:10px}
.segment button{padding:6px 15px;border-radius:7px;font-weight:600;font-size:13px}
.segment button[aria-pressed=true]{color:white;background:var(--pine)}
#sample{padding:0 0 0 10px;border-left:3px solid var(--fresh);font-size:13px;color:var(--mute)}
#sample.bias{border-color:#d39334;color:#814607}
section,#summary{border-radius:15px;background:white;border:1px solid var(--line);box-shadow:0 2px 4px #1a3c4605;min-width:0}
#summary{display:grid;grid-template-columns:repeat(4,1fr);margin:16px 0;padding:17px 0}
#summary div{padding:0 24px;font-size:13px;color:var(--mute);border-left:1px solid var(--line)}
#summary div:first-child{border:none}
#summary strong{display:block;color:var(--ink);font-size:28px;line-height:1.4}
#summary small{font-size:14px;color:var(--mute);font-weight:500}
#summary span{font-size:12px}
section{padding:20px}
.legend,.help,.note,footer{color:var(--mute);font-size:12px}
.legend span:before{display:inline-block;content:"";width:10px;height:10px;border-radius:3px;margin-right:5px}
.legend span:first-child:before,.bar i:first-child{background:var(--fresh)}
.legend span:nth-child(2):before,.bar i:nth-child(2){background:var(--loss)}
.legend span:last-child:before,.bar i:last-child{background:var(--time)}
.line{display:grid;grid-template-columns:110px 1fr 130px 90px repeat(3,78px);align-items:center;text-align:center;width:100%;padding:7px 12px;line-height:1.5;border-radius:6px}
.line>*:first-child{text-align:left}
.line.head{font-size:12px;color:var(--mute);margin-top:9px;border-bottom:1px solid var(--line);border-radius:0}
#scores button[aria-pressed=true]{background:var(--tint);box-shadow:inset 3px 0 var(--fresh)}
.bar{display:flex;overflow:hidden;border-radius:4px;height:14px;gap:0}
.bar i+i{box-shadow:inset 1px 0 #fff8}
.up{color:#087665}
.down{color:#a94332}
.note{margin-top:10px}
.focus{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:14px 20px;background:#f5f8f8;border-radius:9px;padding:13px 15px;margin-top:12px;font-size:13px}
.focus b{color:var(--pine);margin-right:9px}
#medians{margin-top:4px;color:var(--mute);font-size:12px}
#uncertainty{border-left:1px solid var(--line);padding-left:20px}
.duo{display:grid;grid-template-columns:1.17fr 1fr;gap:16px;margin-top:16px}
.pick{gap:6px}
.pick button,.pick select{border:1px solid #cad7db;border-radius:7px;padding:3px 7px;font-size:13px;min-height:31px}
.pick button{min-width:31px;font-weight:bold}
#seat,#counter{color:var(--mute);font-weight:500;font-size:13px}
#spot{margin:14px 0 7px}
#details td:last-child{text-align:right;padding-right:6px}
#mapPane{max-height:394px;overflow:auto;scrollbar-width:thin}
#mapPane,.scroll{margin-top:10px}
.scroll{overflow:auto;margin-top:0}
table{border-collapse:separate;border-spacing:0;width:100%;text-align:center;white-space:nowrap;font-size:13px}
th,td{padding:6px 4px;border-bottom:1px solid #e6eded}
th:first-child{text-align:left}
thead th{padding:8px 3px;background:#f5f8f8;font-weight:600;color:var(--mute);font-size:12px}
#matrix thead th{position:sticky;top:0;z-index:2;line-height:1.35}
#matrix th:first-child{position:sticky;left:0;background:white;z-index:1;padding-left:6px}
#matrix thead th:first-child{z-index:3;background:#f5f8f8}
#matrix td,#matrix tbody th{padding:3px}
#matrix th button{width:100%;text-align:left;padding:5px}
#matrix small{font-weight:400;color:var(--mute);margin-left:3px}
.current,#matrix tr.current th,#matrix .track:is(th){background:var(--tint);color:var(--pine)}
.chip{display:inline-block;padding:4px 0;width:100%;min-width:39px;border-radius:5px;font-size:12px;font-weight:600}
.chip.won{background:#caeee3;color:#095f50}
.chip.lost{background:#e9eef3;color:#435d72}
.chip.late{background:#ffebc6;color:#824b0d}
#matrix .chip:hover{box-shadow:inset 0 0 0 1px var(--pine)}
#matrix .chip[aria-pressed=true]{box-shadow:inset 0 0 0 2px var(--pine)}
footer{padding:18px 3px 30px}
footer p+p{margin-top:5px}
code{overflow-wrap:anywhere;color:var(--mute)}
@media(max-width:1080px){
 .line{grid-template-columns:88px 1fr 105px 74px repeat(3,60px)}
 .duo{grid-template-columns:1fr}
 #summary div{padding:0 16px}
 #mapPane{max-height:315px}
}
@media(max-width:760px){
 header svg{opacity:.4}
 section{padding:14px}
 #summary{grid-template-columns:repeat(2,1fr);gap:11px 0;margin:12px 0;padding:12px 0}
 #summary div{padding:0 11px}
 #summary div:nth-child(3){border:none}
 #summary strong{font-size:22px}
 .line{grid-template-columns:75px 1fr 88px 60px repeat(3,45px);padding:7px 5px;font-size:13px}
 .focus{grid-template-columns:1fr;padding:11px;gap:7px}
 #uncertainty{padding:0;border:0}
 .segment button{padding:6px 10px}
}
@media(max-width:560px){
 main,header>div{width:94%}
 header svg{height:76%;opacity:.35}
 header>div{padding:20px 0}
 h1{font-size:25px}
 h2{font-size:16px}
 .line{grid-template-columns:1.3fr 1.55fr 1.05fr repeat(3,.82fr);padding:7px 4px;gap:1px;font-size:12px}
 .line.head{font-size:11px;margin-top:5px}
 .line.head span:nth-child(2){display:none}
 .bar{grid-row:2;grid-column:1/-1;margin-top:4px;height:6px}
 .duo{gap:12px}
 #summary span{display:block;font-size:11px}
 .legend{gap:7px}
 .pick{width:100%}
 .pick select{flex:1}
 td,th{padding:6px 3px;font-size:12px}
 #matrix th:first-child{max-width:104px}
 #matrix small{display:block;margin-left:0}
 #matrix th button{padding:0}
 #matrix .chip{min-width:28px}
}
@media print{
 .duo{display:block}
 section{break-inside:avoid;box-shadow:none;margin:10px 0}
 #mapPane{max-height:none;overflow:visible}
 header svg,.pick{display:none}
 header,h1,header p,header span{color:var(--ink)}
 *{print-color-adjust:exact}
}
`


export function renderReport(archives){
  const panels=Object.fromEntries(groups.map(g=>[g,project(g,archives[g])]))
  const payload=JSON.stringify({experts:Object.values(experts),panels}).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>雾河战记 · 策略对照</title>
<style>${style}</style></head>
<body>
<header><div>
<svg viewBox="0 0 660 150" aria-hidden="true">
 <circle cx="463" cy="54" r="32" fill="#efcc87"/>
 <path fill="#28535a" d="M20 145 166 69 190 76 260 34 351 92 429 61 490 85 608 28 660 40V150H20Z"/>
 <path fill="#376e70" d="M0 150 245 90 293 103 359 71 392 94 428 81 469 100 550 46 660 90V150Z"/>
 <path fill="#55928c" d="M223 150 387 99H660V150Z"/>
 <path fill="#ffdf98" opacity=".8" d="M438 103h64l-28 2 38 4-65 1 30-3zm10 12h65l-7 2h-68z"/>
 <path fill="#193f47" d="M0 150 154 98 214 114 296 89 424 107 330 121 478 150ZM453 129 574 107 660 73V150H553Z"/>
 <path fill="#103840" d="M163 150 239 128 351 150Zm356 0 141-35v35Z"/>
</svg>
<span>雾河战记　/　离线实验报告</span><h1>七种策略，同图对照</h1>
<p>每张图上，七种策略各打一局。席位、对手和初始战斗随机流固定。</p>
</div></header>
<main>
<noscript>请在浏览器中启用 JavaScript 查看本地交互图表。</noscript>
<nav aria-label="筛选地图">
 <div class="segment" id="groups" role="group" aria-label="图组">
  <button data-group="dev">开发图 · 24 张</button><button data-group="45">旧搜索未胜图 · 17 张</button>
 </div>
 <div class="segment" id="sizes" role="group" aria-label="对局人数">
  <button data-n="0"></button><button data-n="2"></button><button data-n="3"></button><button data-n="4"></button>
 </div>
</nav>
<p id="sample"></p>
<div id="summary" aria-live="polite"></div>
<section aria-labelledby="compare">
 <div class="row">
  <h2 id="compare">胜负分布</h2>
  <div class="legend"><span>胜</span><span>负</span><span>超时</span></div>
 </div>
 <div class="line head">
  <span>选择策略</span><span>每图等权</span><span>胜 / 负 / 超时</span><span>胜率</span><span>新增</span><span>丢失</span><span>净增</span>
 </div>
 <div id="scores"></div>
 <p class="note">按图与基准配对。新增指基准未胜、该策略获胜的图数，丢失则相反。超时单列，配对时算未胜。</p>
 <div class="focus" aria-live="polite">
  <div><b id="expert"></b><span id="desc"></span><p id="medians"></p></div><p id="uncertainty"></p>
 </div>
</section>
<div class="duo">
 <section>
  <div class="row"><h2>地图 × 策略</h2><p class="help">可上下滚动，选择格子查看详情</p></div>
  <div id="mapPane" tabindex="0" role="region" aria-label="逐图胜负">
   <table id="matrix" aria-label="地图与策略胜负矩阵"><thead><tr id="columns"></tr></thead><tbody id="matrixRows"></tbody></table>
  </div>
 </section>
 <section>
  <div class="row">
   <h2>单图结果</h2>
   <div class="pick">
    <button id="previous" aria-label="上一张地图">←</button>
    <select id="chooseMap" aria-label="选择具体地图"></select>
    <button id="next" aria-label="下一张地图">→</button>
   </div>
  </div>
  <div class="row" id="spot" aria-live="polite"><h3><span id="boardTitle"></span>　<span id="seat"></span></h3><span id="counter"></span></div>
  <div class="scroll"><table aria-label="每图回合数及损失">
   <thead><tr><th>策略</th><th>结果</th><th>回合</th><th>损失</th><th>生命占比</th><th>指令</th></tr></thead>
   <tbody id="details"></tbody>
  </table></div>
  <p class="note">损失只计己方。生命占比为终局己方生命值占全场的比例。指令为全席位指令总数。地图编号沿用原始记录，从 0 开始。</p>
 </section>
</div>
<footer>
 <p><b>如何解读</b>　至少一种策略获胜的图数，代表事后逐图挑选赢家的覆盖上限。真实对局需要在结果未知时作出选择。</p>
 <p>胜率采用精确二项区间。配对差使用新增与丢失概率的保守区间，假设地图独立同分布，未对多策略比较作校正。图组经过开发使用或败局筛选，区间仅供参考。</p>
 <p>当前图组摘要指纹　<code id="source"></code></p>
</footer>
</main>
<script>(${dashboard.toString()})(${payload})</script></body></html>
`.replaceAll('\r\n','\n')
}

export function verifyReport(archives,html){
  const expected=digest(renderReport(archives))
  assert.equal(digest(html),expected,'Offline report differs from verified summaries')
  return expected
}

if(import.meta.main){
  const {values:{verify}}=parseArgs({options:{verify:{type:'boolean'}}})
  const home=new URL('../training/mistvale/evolution/relay/',import.meta.url)
  const read=(g,k)=>JSON.parse(readFileSync(new URL(`panel/${g}/${k}.json`,home),'utf8'))
  const archives=Object.fromEntries(groups.map(g=>[g,{config:read(g,'config'),summary:read(g,'summary')}]))
  const path=new URL('策略对照.html',home)
  if(!verify)writeFileSync(path,renderReport(archives))
  const sha256=verifyReport(archives,readFileSync(path,'utf8'))
  console.log(JSON.stringify({file:'training/mistvale/evolution/relay/策略对照.html',verified:true,sha256}))
}
