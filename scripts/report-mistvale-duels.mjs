// node scripts/report-mistvale-duels.mjs --write | --verify
// Only publish the match results. Decision traces and model data stay local.
import assert from 'node:assert/strict'
import {output,sha,src} from './mistvale-parallel.mjs'
import '../games/mistvale/units.js'

const groups=['v12-vs-v11','v12-vs-v10','v12-vs-ordinary','v12-vs-super','v11-vs-v10']
function publicData(report,records){
  assert.equal(report.protocol,'mistvale-league')
  assert.equal(report.schema,1)
  assert.equal(report.duelsSHA256,sha(records),'Duel log does not match the published report')
  const rules=report.settings
  assert.ok(rules.sides===2&&rules.victory==='leaders'&&rules.mode==='war'&&rules.firstSeat==='blue'&&
    rules.swapped==='controllers only'&&rules.timeout==='draw'&&rules.qTrial===false)
  const rows=records.trimEnd().split('\n').map(JSON.parse)
  assert.equal(rows.length,report.games)
  assert.deepEqual(Object.keys(report.matches).sort(),[...groups].sort())
  const matches=groups.map((key,i)=>{
    const [player,rival]=key.split('-vs-')
    const games=rows.filter(g=>g.player===player&&g.rival===rival)
    const maps=new Map(),totals=[0,0,0]
    for(const {config:c,seat,blue,red,w,h,limit,result:r} of games){
      assert.ok([0,1].includes(seat)&&[0,1,null].includes(r.winner))
      assert.deepEqual([blue,red],seat?[rival,player]:[player,rival])
      assert.equal(r.winner===null,r.reason==='timeout')
      const {seed,fog,richness,race,opponent,townLimits}=c
      const cap=townLimits?townLimits.actions+'+'+townLimits.trade:'open'
      assert.ok(['off','partial','all'].includes(fog)&&['1+1','2+1','3+2','open'].includes(cap))
      assert.ok([seed,w,h,limit,r.rounds,richness,race,opponent,...r.losses].every(x=>Number.isSafeInteger(x)&&x>=0))
      assert.ok(race<6&&opponent<6&&r.losses.length===2&&r.rounds>0&&r.rounds<=limit)
      const map={seed,w,h,limit,fog,richness,cap,races:[race,opponent]}
      if(!maps.has(seed))maps.set(seed,{map,legs:[]})
      const entry=maps.get(seed)
      assert.deepEqual(entry.map,map)
      assert.ok(!entry.legs[seat])
      const result=r.winner===null?1:r.winner===seat?0:2
      ++totals[result]
      entry.legs[seat]={result,rounds:r.rounds,losses:[r.losses[seat],r.losses[1-seat]]}
    }
    const {n,wins,draws,losses}=report.matches[key].overall
    assert.equal(n,games.length)
    assert.equal(n,i===0?72:24)
    assert.equal(maps.size,n/2)
    assert.deepEqual(totals,[wins,draws,losses])
    return {player,rival,totals,maps:[...maps.values()].sort((a,b)=>a.map.seed-b.map.seed)}
  })
  const first=matches[0].maps.map(x=>x.map)
  assert.equal(first.length,report.maps)
  for(const pair of matches.slice(1))assert.deepEqual(pair.maps.map(x=>x.map),first.slice(0,12))
  return {matches,clans:globalThis.MV.clans.map(c=>c.name)}
}

const css=String.raw`
:root{color-scheme:dark;--gold:#f1d298;--muted:#aebfca;--line:#344954;--bg:#152632;--w:#73ddc0;--d:#c3cbd5;--l:#ff9984}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:linear-gradient(155deg,#1a3140,#0c1821 550px);color:#eff4f6;font:15px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main{width:min(1080px,94%);margin:auto;padding:28px 0 56px}
header,.line,.score{display:flex;align-items:center;gap:12px}
header img{width:51px}
header div{flex:1}
h1,h2,p{margin:0}
h1,h2{font-family:Georgia,"Songti SC",SimSun,serif;color:#fff1d5}
h1{font-size:clamp(20px,4vw,29px)}
h2{font-size:21px}
small,.note,label,details,footer{color:var(--muted);font-size:13px}
button,select{cursor:pointer;font:inherit;border:1px solid var(--line);color:inherit;background:#162936;border-radius:7px;padding:8px 10px;min-height:42px}
button:hover,select:hover{border-color:#92adba}
:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
#language{font-size:14px}
details{margin:16px 0 22px;border-block:1px solid var(--line);padding:10px 0}
summary{cursor:pointer;color:var(--gold);font-size:14px}
details p{margin:8px 0 0;max-width:92ch}
nav{display:grid;grid-template-columns:repeat(5,1fr);gap:9px}
nav button{display:grid;grid-template-rows:1fr auto auto;gap:8px;text-align:left;padding:14px}
nav button[aria-pressed=true]{background:linear-gradient(130deg,#334544,#213241);border-color:var(--gold);box-shadow:inset 0 2px var(--gold)}
nav b{align-self:start;font-size:15px;line-height:1.3}
.w{color:var(--w)}.d{color:var(--d)}.l{color:var(--l)}
.score{justify-content:space-between;gap:4px;font-size:14px;flex-wrap:wrap}
.score span{white-space:nowrap}
.bar{display:flex;gap:2px;height:5px;overflow:hidden;border-radius:2px}
.bar i{background:currentColor}
.filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) auto auto;gap:12px;align-items:end;margin-top:20px}
select{display:block;margin-top:4px;width:100%;color:#f5f8fc;font-size:15px}
label:has(input){display:flex;align-items:center;gap:5px;min-height:42px;cursor:pointer}input{accent-color:var(--gold);width:16px;height:16px}
#reset{color:var(--gold);background:none}
#heading{margin-top:22px;justify-content:space-between;flex-wrap:wrap}
#summary{margin:14px 0 20px;display:grid;grid-template-columns:repeat(4,1fr);border-block:1px solid var(--line)}
#summary div{padding:14px 6px}
#summary strong{display:block;font-size:clamp(18px,3vw,26px);line-height:1.25;margin:4px 0}
#summary div:first-child strong{color:var(--gold)}
article{margin:12px 0;border:1px solid var(--line);border-radius:9px;background:var(--bg);overflow:hidden}
.meta{display:flex;align-items:center;flex-wrap:wrap;gap:5px 20px;background:#203643;color:#ccdae1;font-size:13px;padding:10px 16px}
.meta b{color:var(--gold);font-size:15px}
.meta code{margin-left:auto;color:#adbfcb}
.leg{display:grid;grid-template-columns:1.1fr .7fr 3.3fr 1.4fr 1.6fr;align-items:center;gap:12px;padding:13px 16px}
.leg+.leg{border-top:1px solid #2a3f4d}
.leg>span:nth-last-child(-n+2){text-align:right}
.leg small{margin-right:7px}
.leg em{color:#8ba2b0;font-size:12px;font-style:normal;margin:0 6px}
.blue{color:#a0d7ff}.red{color:#ffb8ab}
.empty{padding:32px 8px;text-align:center}
footer{display:flex;justify-content:space-between;margin-top:24px;gap:18px;flex-wrap:wrap}
a{color:var(--gold)}
@media(max-width:910px){
.filters{grid-template-columns:repeat(3,1fr)}
nav{grid-template-columns:repeat(6,1fr)}
nav button{grid-column:span 2}
nav button:nth-child(n+4){grid-column:span 3}
.leg{grid-template-columns:1.25fr .8fr 2.6fr 1.3fr 1.4fr;font-size:14px}
.leg small{display:block;margin:0}
}
@media(max-width:620px){
main{padding-top:16px;width:92%}
header{gap:7px}header img{width:35px}
header small{font-size:12px}
nav{grid-template-columns:1fr;gap:6px}
nav button,nav button:nth-child(n+4){grid-column:auto;grid-template-columns:1fr auto;grid-template-rows:auto auto;align-items:center;gap:6px;padding:9px 11px}
nav b{align-self:center;font-size:14px}
.score{gap:8px;font-size:13px}
.bar{grid-column:1/-1;height:3px}
.filters{grid-template-columns:1fr 1fr;gap:9px}
#reset{grid-column:2}
#summary{grid-template-columns:1fr 1fr;padding:6px 0}
#summary div{padding:7px 0}
.leg{grid-template-columns:auto 1fr auto auto;gap:7px 12px;padding:11px 12px}
.leg .races{grid-row:2;grid-column:1/3}
.leg>span:nth-last-child(-n+2){grid-row:1/3}
.meta{gap:4px 12px;padding:10px 12px}.meta code{margin-left:0}
}
@media(max-width:405px){
.leg{grid-template-columns:1fr auto auto;gap:6px}
.leg .races{grid-column:1/4}
.leg>span:nth-last-child(-n+2){grid-row:3;text-align:left}
.leg>span:last-child{grid-column:2/4}
.leg small{display:inline;margin-right:6px}
}
`

function dashboard({matches,clans}){
  const $=id=>document.getElementById(id)
  let lang='zh',selected=0
  const t=(zh,en)=>lang==='zh'?zh:en
  const name=k=>k==='ordinary'?t('普通托管','Autoplay'):k==='super'?t('原版超级托管','Classic Super'):k.toUpperCase()
  const title=p=>name(p.player)+' vs '+name(p.rival)
  const fog=k=>({off:t('无雾','Clear'),partial:t('局部迷雾','Partial fog'),all:t('全迷雾','Full fog')})[k]
  const limits=k=>k==='open'?t('不限次','Unlimited'):t('城镇 / 交易 ','Town / trade ')+k.replace('+',' / ')
  const seat=i=>i?t('红方后手','Red · second'):t('蓝方先手','Blue · first')
  const outcomes=()=>[t('胜','Win'),t('平','Draw'),t('负','Loss')]
  const classes=['w','d','l']
  const num=n=>Number(n.toFixed(1))
  const filters={fog:'',budget:'',seat:'',result:''}
  function bar(values){
    const parts=values.map((n,i)=>n?'<i class="'+classes[i]+'" style="flex:'+n+'"></i>':'')
    return '<span class="bar" aria-hidden="true">'+parts.join('')+'</span>'
  }
  function score(values){
    return '<span class="score">'+values.map((n,i)=>'<span class="'+classes[i]+'">'+n+' '+t(outcomes()[i],['W','D','L'][i])+'</span>').join('')+'</span>'
  }
  function menu(id,label,opts){
    return '<label>'+label+'<select id="'+id+'">'+[['',t('全部','All')],...opts].map(([value,caption])=>
      '<option value="'+value+'"'+(String(value)===filters[id]?' selected':'')+'>'+caption+'</option>').join('')+'</select></label>'
  }
  function setup(){
    document.documentElement.lang=lang==='zh'?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · AI 对战报告','Mistvale · AI duels')
    $('language').textContent=t('English','中文')
    $('scope').textContent=t('36 张留出地图 · 168 局双人对战','36 held-out maps · 168 two-player games')
    $('rules').innerHTML='<summary>'+t('对战规则与统计口径','Match rules and scoring')+'</summary><p>'+
      t('本次测试限于高难度双人战争大图，目标为击败敌方领主，未开启中立种族和边境事件。结果仅代表这批地图，不能直接推断剧情战役或多人混战表现。',
        'These tests cover hard, two-player war maps with a lord objective. Neutral factions and frontier events are off. Results apply to this set only. Campaigns and multiplayer battles are outside its scope.')+'</p><p>'+
      t('每图两局，蓝方先手。第二局只交换 AI，地形、种族、初始部署和种子保持不变。V12 对 V11 测试 36 图，其他四组共用其中前 12 图。普通托管和原版超级托管都关闭了大地图模型。',
        'Blue moves first. Each map is played twice, swapping only the controllers. Terrain, factions, opening armies and seed stay fixed. V12 faces V11 on all 36 maps. Other pairings use the same first 12. Both legacy autoplay modes run with the large-map model off.')+'</p><p>'+
      t('胜负和先后手从左侧 AI 的视角统计。达到回合上限仍未决出胜负计平局。胜率为胜场除以全部场次，包含平局。伤亡只计阵亡单位。城镇和交易数字表示每回合的总操作上限及其中可交易的次数。',
        'Results and move order refer to the first named AI. An unresolved game at the round limit is a draw. Win rate divides wins by all games, including draws. Losses count dead units. Town limits give the total actions per turn and how many may be trades.')+'</p>'
    $('pairs').setAttribute('aria-label',t('选择对战组合','Select a pairing'))
    $('pairs').innerHTML=matches.map((p,i)=>'<button data-pair="'+i+'"><b>'+title(p)+'</b>'+score(p.totals)+bar(p.totals)+'</button>').join('')
    $('filters').innerHTML=menu('fog',t('地图迷雾','Visibility'),['off','partial','all'].map(k=>[k,fog(k)]))+
      menu('budget',t('城镇预算','Town budget'),[['limited',t('有限额','Limited')],...['open','1+1','2+1','3+2'].map(k=>[k,limits(k)])])+
      menu('seat',t('先后手','Move order'),[[0,seat(0)],[1,seat(1)]])+
      menu('result',t('赛果','Outcome'),outcomes().map((label,i)=>[i,label]))+
      '<label><input id="common" type="checkbox"'+(common?' checked':'')+'> '+t('仅共同 12 图','Shared 12 only')+'</label>'+
      '<button id="reset">'+t('重置筛选','Reset filters')+'</button>'
    $('reset').onclick=()=>{
      for(const id in filters)$(id).value=filters[id]=''
      $('common').checked=common=false
      render()
    }
    $('top').textContent=t('返回顶部 ↑','Back to top ↑')
    $('foot').textContent=t('雾河战记 · 双人对战评估','Mistvale · Two-player evaluation')
    render()
  }
  function legMarkup(map,leg,i){
    const clan=j=>clans[map.races[j]][lang]
    return '<div class="leg"><span class="'+(i?'red':'blue')+'">'+seat(i)+'</span><b class="'+classes[leg.result]+'">'+outcomes()[leg.result]+'</b>'+
      '<span class="races">'+clan(i)+'<em>vs</em>'+clan(1-i)+'</span>'+
      '<span><small>'+t('回合','Round')+'</small>'+leg.rounds+' / '+map.limit+'</span>'+
      '<span><small>'+t('阵亡','Deaths')+'</small>'+leg.losses.join(' / ')+'</span></div>'
  }
  function render(){
    const p=matches[selected]
    Array.from($('pairs').children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===selected)))
    const counts=[0,0,0],dead=[0,0]
    let rounds=0,n=0,m=0,html=''
    p.maps.forEach(({map,legs},index)=>{
      const {fog:f,budget:b,seat:s,result:r}=filters
      if(common&&index>=12||f&&map.fog!==f||b&&(b==='limited'?map.cap==='open':b!==map.cap))return
      let body=''
      legs.forEach((leg,i)=>{
        if(s&&+s!==i||r&&+r!==leg.result)return
        counts[leg.result]++
        rounds+=leg.rounds
        dead[0]+=leg.losses[0]
        dead[1]+=leg.losses[1]
        n++
        body+=legMarkup(map,leg,i)
      })
      if(!body)return
      m++
      html+='<article><div class="meta"><b>'+t('地图 ','Map ')+String(index+1).padStart(2,'0')+'</b><span>'+map.w+' × '+map.h+'</span><span>'+fog(map.fog)+'</span>'+
        '<span>'+t('资源丰度 ','Richness ')+map.richness+'</span><span>'+limits(map.cap)+'</span><code>'+t('种子 ','Seed ')+map.seed+'</code></div>'+body+'</article>'
    })
    $('match').textContent=title(p)
    $('count').textContent=t(m+' 张地图 · '+n+' 局',m+' maps · '+n+' games')
    const metric=(name,value)=>'<div><small>'+name+'</small><strong>'+value+'</strong></div>'
    $('summary').innerHTML=metric(t('胜率','Win rate'),n?num(100*counts[0]/n)+'%':'—')+
      metric(t('胜 / 平 / 负','Wins / draws / losses'),counts.join(' / '))+
      metric(t('平均回合','Mean rounds'),n?num(rounds/n):'—')+
      metric(t('场均阵亡','Mean deaths'),n?dead.map(x=>num(x/n)).join(' / '):'—')
    $('legend').textContent=t('先后手和胜负均指 '+name(p.player)+'。种族和阵亡按 '+name(p.player)+' / '+name(p.rival)+' 排列。',
      'Order and result refer to '+name(p.player)+'. Factions and deaths follow '+name(p.player)+' / '+name(p.rival)+'.')
    $('maps').innerHTML=html||'<p class="empty">'+t('没有符合条件的对局。请调整筛选条件。','No games match these filters. Try a wider selection.')+'</p>'
  }
  let common=false
  $('pairs').onclick=e=>{
    const button=e.target.closest('button')
    if(button){selected=+button.dataset.pair;render()}
  }
  $('filters').onchange=({target})=>{
    if(target.id==='common')common=target.checked
    else filters[target.id]=target.value
    render()
  }
  $('language').onclick=()=>{lang=lang==='zh'?'en':'zh';setup()}
  setup()
}


export function page(report,records){
  const data=JSON.stringify(publicData(report,records)).replaceAll('<','\\u003c')
  const crest=src(new URL('../games/mistvale/art/crest.svg',import.meta.url))
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="duels-sha256" content="${report.duelsSHA256}">
<title>雾河战记 · AI 对战报告</title>
<style>${css}</style>
</head>
<body>
<main id="start">
<header>
  <img alt="" src="data:image/svg+xml;base64,${Buffer.from(crest).toString('base64')}">
  <div><h1 id="title"></h1><small id="scope"></small></div>
  <button id="language"></button>
</header>
<details id="rules"></details>
<nav id="pairs"></nav>
<div id="filters" class="filters"></div>
<div class="line" id="heading"><h2 id="match"></h2><span class="note" id="count" aria-live="polite"></span></div>
<div id="summary"></div>
<p class="note" id="legend"></p>
<section id="maps" aria-labelledby="match"></section>
<footer><span id="foot"></span><a href="#start" id="top"></a></footer>
</main>
<script>(${dashboard.toString()})(${data})</script>
</body>
</html>
`
}
if(import.meta.main){
  const [mode,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&['--write','--verify'].includes(mode),'Use --write or --verify')
  const dir=new URL('../training/mistvale/q-v12/',import.meta.url)
  const report=JSON.parse(src(new URL('duel-report.json',dir)))
  const html=page(report,src(new URL('duels.jsonl',dir))).replaceAll('\r\n','\n')
  output(new URL('../release/Mistvale-Duels.html',import.meta.url),html,mode)
  console.log(mode,'Mistvale-Duels.html',report.games,'games',sha(html))
}
