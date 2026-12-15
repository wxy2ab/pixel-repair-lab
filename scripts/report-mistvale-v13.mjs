// Run after arena-mistvale-v13.mjs summary test --verify.
// Embed the four held-out summaries only. All charts run offline.
import assert from 'node:assert/strict'
import {arenaDir,pools} from './mistvale-v13-maps.mjs'
import {output,src,sha} from './mistvale-parallel.mjs'
import '../games/mistvale/units.js'

const clans=globalThis.MV.clans.map(c=>c.name)
const keys=['summary',...Object.keys(pools)]
function extract(panels){
  const all=panels.summary.report
  for(const key of keys){
    const panel=panels[key],report=panel.report
    assert.equal(panel.split,'test','Only held-out panels belong in this report')
    assert.match(panel.sha256,/^[a-f0-9]{64}$/)
    assert.match(panel.digest,/^[a-f0-9]{64}$/)
    assert.equal(panel.digest,panels.summary.digest,'Mismatched arena versions')
    if(key!=='summary'){
      assert.equal(panel.pool,key)
      assert.equal(panel.count,report.all.maps)
      assert.equal(panel.count*pools[key],report.all.games)
      assert.deepEqual(report.all,all[key],'Outdated aggregate panel')
    }
    for(let i=0;i<6;i++)assert.ok(report['race'+i])
    for(const t of Object.values(report)){
      assert.equal(t.games,t.wins+t.draws+t.losses)
      assert.ok(t.maps>0&&t.maps<=t.games&&t.timeouts<=t.draws&&t.v124Seats>=t.games)
      assert.equal(t.rate,Math.round(1000*t.wins/t.games)/10)
      assert.equal(t.v124Rate,Math.round(1000*t.v124Wins/t.v124Seats)/10)
      assert.ok(Math.abs(t.rate-t.matchedRate-t.gapPP)<.15)
      for(const pair of [t.rateCI,t.gapCI])if(pair!==null){
        assert.ok(pair.length===2&&pair[0]<=pair[1]&&pair.every(n=>Number.isFinite(n)&&Math.abs(n)<=100))
      }
    }
  }
  for(const k of ['games','maps','wins','losses','draws','timeouts','v124Wins','v124Seats']){
    assert.equal(all.all[k],Object.keys(pools).reduce((n,p)=>n+all[p][k],0))
  }
  return Object.fromEntries(keys.map(k=>[k,panels[k].report]))
}

const css=`
:root{color-scheme:dark;--paper:#edf4f5;--gold:#ffd697;--blue:#94d6ee;--mint:#91e5c9;--low:#ffab9e;--hint:#afc5cf;--line:#354e5b;--panel:#152834}
*{box-sizing:border-box;min-width:0}
body{margin:0;color:var(--paper);background:radial-gradient(ellipse 850px 530px at 48% 0,#234654,transparent),#091721;font:15px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main{width:min(1020px,93%);margin:auto;padding:24px 0 32px}
h1,h2,p,dl,dd,figure{margin:0}
h1,h2{color:#ffebc5;font:600 clamp(20px,3.1vw,31px)/1.3 Georgia,"Songti SC",serif}
h2{font-size:21px}
header,footer,.line{display:flex;align-items:center;justify-content:space-between;gap:12px}
header,footer{border-bottom:1px solid var(--line);padding-bottom:17px}
header div{flex:1}header img{width:52px}
small,.note,dt,summary,footer{font-size:13px;font-weight:400;color:var(--hint)}
small,.hint{display:block}
strong,b{font-weight:600}
a,summary,.gold{color:var(--gold)}
.blue{color:var(--blue)}
button{background:#142936;color:var(--paper);border:1px solid #40606f;border-radius:9px;min-height:43px;padding:8px 13px;font:inherit;cursor:pointer}
button:hover{border-color:var(--mint)}
button[aria-pressed=true]{background:#304249;color:var(--gold);border-color:var(--gold);box-shadow:inset 0 -2px var(--gold)}
:focus-visible{outline:2px solid var(--mint);outline-offset:3px}
#scope{font-size:14px;margin-top:3px}
#intro{margin:13px 0 16px}
nav,.summary{display:grid;gap:10px}
#sides{grid-template-columns:repeat(4,1fr)}
#sides button{display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap}
#sides b{font-size:19px}
.line{margin:21px 0 11px;flex-wrap:wrap;gap:5px}
.panel,.table{background:var(--panel);border:1px solid var(--line);border-radius:13px}
.panel{background:linear-gradient(126deg,#213e4b,#112431);padding:16px 20px}
.summary{grid-template-columns:repeat(3,1fr)}
.summary>div+div{border-left:1px solid #3d5763;padding-left:20px}
dt{font-size:15px}
dd strong{display:block;font-size:clamp(26px,4vw,37px);line-height:1.4}
dd p{font-size:14px}
#score{display:flex;gap:9px 20px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:11px;margin-top:14px;font-size:14px}
#reading{margin-top:10px}
#rule{margin-top:6px}
#tabs{grid-template-columns:repeat(5,1fr);margin-bottom:11px}
.table{padding:0 16px}
.row{display:grid;grid-template-columns:1.4fr 1fr 1fr 2.1fr;gap:8px 16px;align-items:center;padding:12px 0}
.row+.row{border-top:1px solid var(--line)}
.row .metric,.head>span{text-align:right}
.row .metric strong{font-size:18px}
.row .metric small{color:var(--hint)}
.head{font-size:14px;color:#d4e3e7;padding:9px 0}
.head>span:first-child{text-align:left}
.head>span:last-child{text-align:center}
.gap{display:grid;grid-template-columns:1fr 1.1fr;align-items:center;gap:6px 14px}
.gap b{font-size:17px}
.gap p{text-align:right}
.high{color:var(--mint)}
.low{color:var(--low)}
.axis{height:2px;margin:11px 6px;background:#546d7b;position:relative}
.axis:before,.axis i,.axis em{position:absolute;display:block}
.axis:before{content:"";left:50%;width:1px;top:-10px;height:22px;background:#b8c6cc}
.axis i{height:4px;top:-1px;border-radius:2px;background:currentColor}
.axis em{top:1px;transform:translate(-50%,-50%) rotate(45deg);width:11px;height:11px;background:currentColor;border:1px solid #101d25}
#caption{margin:9px 0 13px}
details{border-top:1px solid var(--line);padding:8px 0}
summary{cursor:pointer;padding:5px 0;font-size:15px}
details p{color:var(--hint);font-size:14px;margin:5px 0}
footer{border:0;border-top:1px solid var(--line);margin-top:16px;padding-top:14px}
.mobile{display:none}
@media(min-width:811px){
.head>span:last-child{display:grid;grid-template-columns:1fr 1.1fr;gap:14px}
.head>span:last-child:after{content:"95%";text-align:right}
}
@media(max-width:810px){
.gap{grid-template-columns:1fr;gap:4px}
.gap p{text-align:center}
.row{gap:6px 9px;grid-template-columns:1.4fr 1fr 1fr 1.7fr}
.panel,.table{padding-left:14px;padding-right:14px}
.summary>div+div{padding-left:13px}
#sides button{display:block;padding:6px}
#sides b{display:block}
nav{gap:6px}
#tabs button{padding:7px 4px;font-size:14px}
}
@media(max-width:600px){
header img{width:36px}header{gap:8px;padding-bottom:10px}
main{padding:13px 0 24px}h2{font-size:19px}
header button{padding:6px 8px;font-size:14px}
#scope{font-size:12px}#intro{font-size:14px;margin:10px 0}
.line{margin:15px 0 9px}
#sides button{font-size:13px;padding:6px 2px}
#sides b{font-size:16px}
.panel{padding:11px}
.summary{grid-template-columns:1fr 1fr;gap:9px}
.summary>div+div{padding-left:10px}
.summary>div:last-child{grid-column:1/-1;border:0;padding:8px 0 0;border-top:1px solid var(--line);display:flex;gap:7px;align-items:center;justify-content:space-between}
.summary>div:last-child dd{text-align:right}
.summary>div:last-child strong{font-size:21px}
dt,dd p,#score{font-size:13px}
#score{gap:4px 12px;margin-top:9px;padding-top:8px}
#tabs{grid-template-columns:repeat(6,1fr)}
#tabs button{grid-column:span 2}#tabs button:nth-child(n+4){grid-column:span 3}
.table{padding:0 11px}
.head{display:none}
.row:not(.head){grid-template-columns:1fr 1fr;gap:5px 9px}
.row strong{font-size:17px}
.row>div:first-child{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:6px}
.row>div:first-child small{text-align:right}
.row .metric{text-align:left}
.row .metric:nth-child(3){text-align:right}
.gap{grid-column:1/-1;grid-template-columns:1fr 1.45fr;gap:10px}
.gap p{text-align:right}
.gap b{font-size:15px}
.mobile{display:inline;font-size:13px}
small{font-size:12px}
}
`

function dashboard(data,names){
  const $=id=>document.getElementById(id)
  let zh=true,scope='summary',tab='races'
  const t=(a,b)=>zh?a:b
  const pct=n=>n.toFixed(1)+'%'
  const sign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1)
  const range=(ci,fn)=>ci?'['+ci.map(fn).join(', ')+']':t('样本不足或无变异','Sparse or constant')
  const size=v=>t(v.maps+' 张图 · '+v.games+' 局',v.maps+' maps · '+v.games+' games')
  const ratio=(a,b)=>a+' / '+b
  const tone=v=>!v.gapCI?'':v.gapCI[0]>0?'high':v.gapCI[1]<0?'low':''
  const side=k=>({summary:t('全部','All'),duel:t('双人','Duels'),three:t('三方','3-way'),four:t('四方','4-way')})[k]
  const clans=()=>Object.fromEntries(names.map((name,i)=>['race'+i,name[zh?'zh':'en']]))
  function tabs(){
    return {
      races:[t('六族','Factions'),clans()],
      fog:[t('迷雾','Fog'),{fog:t('全迷雾','Full fog'),partial:t('局部迷雾','Partial fog'),clear:t('无雾','Clear'),
        fogOne:t('全雾 · 操作与交易各限 1 次','Full fog · caps 1 / 1'),
        fogCityEliminate:t('全雾 · 经营全歼','Full fog · city elimination')}],
      economy:[t('城镇','Town limits'),{open:t('不限次数','No limits'),restricted:t('有操作限制','With limits'),
        one:t('操作 1 次 · 交易 1 次','1 action · 1 trade'),two:t('操作 2 次 · 交易 1 次','2 actions · 1 trade'),
        categoryCaps:t('分项限次','Category limits'),sixBuildings:t('六建筑目标','Six buildings'),
        shifted:t('分项限次或六建筑','Category limits or six buildings')}],
      goals:[t('玩法与目标','Modes & goals'),{war:t('战略','War'),city:t('经营','City'),
        leaders:t('击败领主','Defeat lords'),eliminate:t('全歼','Elimination'),
        warLeaders:t('战略 · 击败领主','War · defeat lords'),cityEliminate:t('经营 · 全歼','City · elimination'),
        project:t('指定工程','Project required'),large:'41 × 31',poor:t('资源贫瘠','Sparse resources')}],
      seats:[t('座次与重点对局','Seats & focus'),{seat1:t('第 1 席','Seat 1'),seat2:t('第 2 席','Seat 2'),
        seat3:t('第 3 席','Seat 3'),seat4:t('第 4 席','Seat 4'),
        tide3:t('海族 · 三方全歼','Tidekin · 3-way elimination'),tide4:t('海族 · 四方','Tidekin · 4-way'),
        dusk4:t('亡灵 · 四方','Duskborn · 4-way')}]
    }
  }
  function headings(){
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 对战报告','Mistvale · Arena report')
    $('scope').textContent='V13 × V12.4 · '+t('保留测试集','Held-out test')+' · '+size(data.summary.all)
    $('language').textContent=t('English','中文')
    $('intro').textContent=t('每局由 V13 指挥一方，V12.4 分别指挥其余各方，各自为战。V13 在每张地图上依次接手各个席位，种族和出手顺序保持不变。下方按钮显示 V13 胜率。',
      'One V13 seat faces independent V12.4 opponents. V13 rotates through every seat with factions and turn order fixed. Buttons show V13 win rates.')
    $('sides').setAttribute('aria-label',t('参赛方数','Number of armies'))
    $('tabs').setAttribute('aria-label',t('比较维度','Compare by'))
    $('sides').innerHTML=Object.entries(data).map(([key,p])=>
      '<button value="'+key+'">'+side(key)+'<b>'+pct(p.all.rate)+'</b></button>').join('')
    $('tabs').innerHTML=Object.entries(tabs()).map(([key,[name]])=>'<button value="'+key+'">'+name+'</button>').join('')
    $('method').textContent=t('如何解读结果','How to read the results')
    $('scopeNote').textContent=t('本页只收录保留集的单层随机地图，尺寸为 33 × 25 和 41 × 31。开发对局单独记录。场景可能重叠，样本量小的分组容易受个别地图影响。',
      'This report covers held-out, single-layer 33 × 25 and 41 × 31 maps. Development games are kept separate. Scenarios can overlap, and a few maps can sway small groups.')
    $('comparison').textContent=t('每席胜率用 V12.4 在对应座位和种族的胜局除以其参赛席次。每个 V13 座位在双人、三方、四方各有 1、2、3 个 V12.4 对照。计算同席差值时，先在每个座位平均 V12.4 的结果，再按 V13 的对局数加权。',
      'Per-seat rate divides V12.4 wins by its entries on the matching faction and seat. Every V13 seat has 1, 2 or 3 V12.4 comparisons in duels, three-way or four-way games. The paired gap averages those comparisons for each V13 seat before pooling games.')
    $('uncertainty').textContent=t('95% 区间按参赛方数分层，以整张地图为单位重复抽样 4,000 次。同图换位的几局始终一同抽取。少于 6 张图或区间两端相同时省略区间。各分组单独估算，建议结合样本量解读。',
      'The 95% intervals use 4,000 bootstrap samples of whole maps, stratified by army count. Rotations of a map stay together. Intervals are omitted for fewer than six maps or identical endpoints. Groups are estimated separately. Check the sample sizes.')
    $('drawRule').textContent=t('超时计平局，所有未决局均计入分母。经营图还需完成建筑和指定工程。全歼模式中，失去领主的各方按同一规则指挥残军。',
      'Timeouts count as draws. All unresolved games stay in the denominator. City victories also require construction and any specified project. Lordless armies in elimination use the same fallback for all seats.')
    $('foot').textContent=t('雾河战记 · 离线战报','Mistvale · Offline results')
    $('top').textContent=t('回到顶部 ↑','Back to top ↑')
    paint()
  }
  function totals(v){
    $('subtitle').textContent=side(scope)+t(' · 胜率对比',' · Win rates')
    $('sample').textContent=size(v)
    $('totals').innerHTML='<div><dt class="gold">'+t('V13 胜率','V13 win rate')+'</dt><dd><strong class="gold">'+
      pct(v.rate)+'</strong><p>'+ratio(v.wins,v.games)+t(' 局',' games')+'</p><small>95% '+range(v.rateCI,pct)+'</small></dd></div>'+
      '<div><dt class="blue">'+t('V12.4 每席胜率','V12.4 per seat')+'</dt><dd><strong class="blue">'+pct(v.v124Rate)+
      '</strong><p>'+ratio(v.v124Wins,v.v124Seats)+t(' 席次',' entries')+'</p><small>'+
      t('同席加权 ','Matched ')+pct(v.matchedRate)+'</small></dd></div>'+
      '<div><dt>'+t('同席差值 · 百分点','Paired gap · pp')+'</dt><dd><strong class="'+tone(v)+'">'+sign(v.gapPP)+
      '</strong><small>95% '+range(v.gapCI,sign)+'</small></dd></div>'
    $('score').innerHTML='<span>V13 '+t('胜 ','wins ')+v.wins+'</span><span>'+t('任一 V12.4 胜 ','Any V12.4 win ')+v.losses+'</span>'+
      '<span>'+t('平 ','Draws ')+v.draws+t('（含超时 '+v.timeouts+'）',' ('+v.timeouts+' timeouts)')+'</span>'+
      '<span>'+t('平均 '+v.meanRounds+' 回合',v.meanRounds+' rounds on average')+'</span>'
    const ci=v.gapCI
    $('reading').textContent=!ci?t('当前样本无法给出稳定的差值区间。','This sample does not yield a useful gap interval.'):
      ci[0]>0?t('这组对局中，V13 的同席胜率差值区间高于零。','V13’s paired win-rate gap stays above zero in this group.'):
      ci[1]<0?t('这组对局中，V13 的同席胜率差值区间低于零。','V13’s paired win-rate gap stays below zero in this group.'):
      t('同席胜率差值区间包含零，当前样本尚难区分双方强弱。','The paired interval includes zero. This sample does not clearly separate the two sides.')
    $('rule').textContent=t('同席差值等于 V13 胜率减去 V12.4 同席加权胜率。混合不同参赛方数时，每席胜率和同席加权胜率可能不同。',
      'The gap subtracts the matched V12.4 rate from the V13 rate. Per-seat and matched rates may differ when combining army counts.')
  }
  function row(label,v){
    const metric=(name,css,value,n,d)=>'<div class="metric '+css+'"><span class="mobile">'+name+' </span><strong>'+
      pct(value)+'</strong><small>'+ratio(n,d)+'</small></div>'
    const bars=v.gapCI?'<i style="left:'+(50+v.gapCI[0]/2)+'%;width:'+((v.gapCI[1]-v.gapCI[0])/2)+'%"></i>':''
    const matched=v.matchedRate!==v.v124Rate?'<small>'+t('同席 ','Matched ')+pct(v.matchedRate)+'</small>':''
    return '<div class="row"><div><strong>'+label+'</strong><small>'+size(v)+'</small></div>'+
      metric('V13','gold',v.rate,v.wins,v.games)+metric(t('V12.4 每席','V12.4 / seat'),'blue',v.v124Rate,v.v124Wins,v.v124Seats)+
      '<div class="gap '+tone(v)+'"><div class="axis" aria-hidden="true">'+bars+'<em style="left:'+(50+v.gapPP/2)+'%"></em></div>'+
      '<p><b>'+sign(v.gapPP)+t(' 个百分点',' pp')+'</b><small>'+range(v.gapCI,sign)+'</small>'+matched+'</p></div></div>'
  }
  function paint(){
    for(const b of $('sides').children)b.setAttribute('aria-pressed',b.value===scope)
    for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.value===tab)
    const p=data[scope],[title,groups]=tabs()[tab]
    totals(p.all)
    $('by').textContent=side(scope)+' · '+title
    $('chartNote').textContent=t('同席胜率差值与 95% 区间','Paired win-rate gap and 95% interval')
    $('chart').innerHTML='<div class="row head"><span>'+t('分组','Group')+'</span><span class="gold">V13</span>'+
      '<span class="blue">'+t('V12.4 每席','V12.4 / seat')+'</span><span>'+t('← V12.4 领先　0　V13 领先 →','← V12.4 leads　0　V13 leads →')+'</span></div>'+
      Object.entries(groups).filter(([id])=>p[id]).map(([id,name])=>row(name,p[id])).join('')
    const caps=tab==='economy'?t('交易消耗一次城镇操作。分项限次为每回合共 3 次操作，其中交易、建设、训练、制作各限 1 次。',
      'Trades consume a town action. Category limits allow 3 actions total per turn with at most 1 each for trading, construction, training and crafting.'):''
    $('caption').textContent=t('中线为零，向右代表 V13 领先。菱形为差值，横线为 95% 区间，刻度从 −100 到 +100 个百分点。',
      'Right of center favors V13. Diamonds show paired gaps. Lines show 95% intervals on a fixed −100 to +100 pp scale.')+' '+caps
  }
  for(const id of ['sides','tabs'])$(id).onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(id==='sides')scope=b.value
    else tab=b.value
    paint()
  }
  $('language').onclick=()=>{zh=!zh;headings()}
  headings()
}

export function page(panels){
  const data=extract(panels)
  const json=v=>JSON.stringify(v).replaceAll('<','\\u003c')
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="test-sha256" content="${panels.summary.sha256}">
<title>雾河战记 · 对战报告</title>
<style>${css}</style>
</head>
<body>
<main id="start">
<header><img src="data:image/svg+xml;base64,${crest}" alt="">
  <div><h1 id="title"></h1><small id="scope"></small></div>
  <button id="language"></button>
</header>
<p id="intro"></p>
<nav id="sides"></nav>
<div class="line"><h2 id="subtitle" aria-live="polite"></h2><small id="sample"></small></div>
<section class="panel" aria-labelledby="subtitle">
  <dl class="summary" id="totals"></dl>
  <div id="score"></div>
</section>
<p id="reading"></p>
<p class="note" id="rule"></p>
<div class="line"><h2 id="by" aria-live="polite"></h2><small id="chartNote"></small></div>
<nav id="tabs"></nav>
<figure aria-labelledby="by">
  <div class="table" id="chart"></div>
  <figcaption class="note" id="caption"></figcaption>
</figure>
<details><summary id="method"></summary>
  <p id="scopeNote"></p><p id="comparison"></p><p id="uncertainty"></p><p id="drawRule"></p>
</details>
<footer><span id="foot"></span><a id="top" href="#start"></a></footer>
</main>
<script>(${dashboard.toString()})(${json(data)},${json(clans)})</script>
</body>
</html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const [mode,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&['--write','--verify'].includes(mode),'Use --write or --verify')
  const panels=Object.fromEntries(keys.map(key=>[key,JSON.parse(src(new URL('test-'+key+'.json',arenaDir)))]))
  const html=page(panels)
  const file='Mistvale-V13.html'
  output(new URL('../release/'+file,import.meta.url),html,mode)
  console.log(mode,file,sha(html))
}
