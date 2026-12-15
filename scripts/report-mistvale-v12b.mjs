// node scripts/report-mistvale-v12b.mjs --write | --verify
import assert from 'node:assert/strict'
import {dir,labels,openings} from './mistvale-v12b-maps.mjs'
import {output,sha,src} from './mistvale-parallel.mjs'
import '../games/mistvale/units.js'

const clans=globalThis.MV.clans.map(c=>c.name)
const index=(n,length)=>Number.isSafeInteger(n)&&n>=0&&n<length

// Validate against the complete held-out schedule. A partial run can
// otherwise bias a comparison by omitting difficult openings or seats.
export function extract(label,records){
  const maps=openings(label,false)
  const seen=new Set(),games=[]
  for(const line of records.trimEnd().split('\n')){
    const {i,config,seat,result}=JSON.parse(line)
    assert.ok(index(i,maps.length),'Unknown opening '+i)
    assert.deepEqual(config,maps[i],label+' opening '+i)
    const {seed,sides=2,fog,size,mode='war',victory='leaders',townLimits:t}=config
    const seats=config.races??[config.race,config.opponent]
    const key=seed+'/'+seat
    assert.ok(index(seat,sides)&&!seen.has(key),'Invalid or duplicate seat '+key)
    seen.add(key)
    const {winner,losses,rounds,reason}=result
    assert.ok(winner===null||index(winner,sides),'Invalid winner '+key)
    assert.equal(winner===null,reason==='timeout'||reason==='draw','Inconsistent result '+key)
    assert.ok(Number.isSafeInteger(rounds)&&rounds>0,'Invalid round '+key)
    assert.ok(Array.isArray(losses)&&losses.length===sides&&losses.every(n=>Number.isSafeInteger(n)&&n>=0),
      'Invalid casualty counts '+key)
    // Whitelist public results. Never include plans, traces or model scores.
    games.push({seed,sides,fog,size,mode,victory,budget:t?t.actions+'+'+t.trade:'open',
      seat,race:seats[seat],winner,losses,rounds,timeout:reason==='timeout',
      outcome:winner===null?'draw':winner===seat?'win':'loss'})
  }
  assert.equal(games.length,maps.reduce((n,m)=>n+(m.sides??2),0),'Missing games for '+label)
  return games.sort((a,b)=>a.seed-b.seed||a.seat-b.seat)
}

// Count entries, including V11 seats defeated by another V11 seat.
export function tally(games){
  const teams=[0,1].map(()=>({entries:0,wins:0,draws:0,losses:0,deaths:0,lossless:0}))
  for(const {seat,winner,losses} of games){
    losses.forEach((dead,j)=>{
      const t=teams[j===seat?0:1]
      ++t.entries
      t.deaths+=dead
      if(winner===null)++t.draws
      else if(j!==winner)++t.losses
      else{
        ++t.wins
        if(!dead)++t.lossless
      }
    })
  }
  return teams
}

const css=String.raw`
:root{color-scheme:dark;--gold:#f5d398;--mist:#b0c6d1;--line:#385361;--panel:#152938;--aqua:#83e0c4;--blue:#99cff5}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse 70% 500px at 28% 0,#214352,transparent),#0d1924;color:#eff6f9;font:15px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main{width:min(1080px,93%);margin:auto;padding:24px 0 48px}
header,.line,.meta,footer{display:flex;align-items:center;gap:8px 16px}
header div{flex:1}header img{width:52px}header{margin-bottom:18px}
h1,h2,p{margin:0}h1,h2{font:650 21px/1.35 Georgia,"Songti SC",serif;color:#ffedc9}
h1{font-size:clamp(20px,4vw,30px)}
small,label,details,footer,.note,dt{font-size:13px;color:var(--mist)}
button,select{font:inherit;cursor:pointer;border:1px solid var(--line);border-radius:8px;padding:8px 12px;background:#1a2e3d;color:#eff6f9;min-height:42px}
button:hover,select:hover{border-color:#93b4c5}:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
nav,#scoreboard,#filters,#maps{display:grid;gap:12px}
nav{grid-template-columns:repeat(3,1fr)}nav button{text-align:left;padding:12px 16px}
nav b,nav small,nav span{display:block}nav b{font-size:17px}
nav span{margin-top:5px;font-size:14px;color:var(--aqua)}
[aria-pressed=true]{border-color:var(--gold);color:var(--gold);background:linear-gradient(135deg,#354646,#203243);box-shadow:inset 0 2px var(--gold)}
#about{margin-top:10px;font-size:14px}
summary,a,#reset{color:var(--gold)}summary{cursor:pointer;font-size:14px;padding:6px 0}
details p{margin:3px 0 8px;max-width:96ch}
#filters{grid-template-columns:repeat(4,1fr);padding:14px 0;margin:6px 0;border-block:1px solid var(--line)}
select{width:100%;margin-top:4px;font-size:15px;padding:6px 8px;display:block}
.line,.meta,footer{justify-content:space-between;flex-wrap:wrap}
main>.line,footer{margin:16px 0 10px}
#reset{background:none;font-size:14px}
#scoreboard{grid-template-columns:1fr 1fr}
.panel,article{background:var(--panel);border:1px solid var(--line);border-radius:10px}
.panel{padding:14px 18px}.line strong{font-size:27px;line-height:1.2}
.line b{color:var(--blue);font-size:20px}.panel:first-child b{color:var(--gold)}
.bar{height:7px;background:#324959;border-radius:4px;margin:12px 0}
.bar i{background:var(--blue);display:block;height:100%;border-radius:inherit}.panel:first-child i{background:var(--gold)}
.score{display:flex;flex-wrap:wrap;gap:5px 14px}
.win{color:var(--aqua)}.loss{color:#ffad97}.draw{color:#d2e0ed}
dl{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0 0;border-top:1px solid var(--line);padding-top:8px}
dd{margin:0;font-size:17px}
.meta{background:#203847;padding:9px 14px;border-radius:10px 10px 0 0;justify-content:flex-start;color:#d4e5ee;font-size:13px}
.meta b{color:var(--gold);font-size:15px}.meta code{margin-left:auto;color:var(--mist)}
.match{display:grid;align-items:center;grid-template-columns:1.7fr .7fr 1.4fr .9fr 1.6fr;gap:6px 14px;padding:11px 14px}
.match+.match{border-top:1px solid var(--line)}.match span:last-child{text-align:right}
.match small{margin-right:6px}.match strong{color:var(--gold)}
#empty{text-align:center;padding:20px 0}
@media(max-width:860px){
.match{grid-template-columns:1.3fr .8fr 1fr .8fr 1.2fr;font-size:14px}
.match small{display:block}.match span:last-child small{margin:0}
#filters{grid-template-columns:repeat(4,1fr);gap:8px}nav button{padding:10px}
}
@media(max-width:690px){
main{padding-top:14px}header{gap:8px;margin-bottom:10px}header img{width:34px}header small{font-size:12px}
h2{font-size:18px}nav{gap:6px}nav button{padding:8px;font-size:14px}
nav b{font-size:15px}nav small,nav span{font-size:12px}
#filters{grid-template-columns:1fr 1fr}#scoreboard{grid-template-columns:1fr;gap:8px}
.panel{padding:11px 14px}.line strong{font-size:23px}.line b{font-size:18px}
.meta{padding:8px 12px;gap:4px 10px}.meta code{margin:0}
.match{grid-template-columns:1.5fr .9fr 1.4fr;gap:5px 8px;padding:10px 12px}
.match small{display:inline}.match span:last-child{grid-column:2/4}.match span:nth-child(3){text-align:right}
}
@media(max-width:440px){
header button{font-size:14px;padding:7px}nav button{padding:7px}nav span{line-height:1.4}
.match{grid-template-columns:1fr auto}.match span:last-child{grid-column:1/3;text-align:left}
.match b,.match span:nth-child(4){text-align:right}.match span:nth-child(3){text-align:left}
}
`

function dashboard(games,clans,tally,balanced){
  const $=id=>document.getElementById(id)
  const fields={2:{},3:{},4:{}}
  let zh=true,sides=2
  const t=(cn,en)=>zh?cn:en
  const teams=['V12.2','V11']
  const sideName=n=>[,,t('双人对战','Duel'),t('三方混战','Three-way'),t('四方混战','Four-way')][n]
  const count=rows=>{
    const n=new Set(rows.map(g=>g.seed)).size
    return t(n+' 图 · '+rows.length+' 局',n+' maps · '+rows.length+' games')
  }
  const seat=j=>t('第 '+(j+1)+' 席','Seat '+(j+1))
  const clan=i=>clans[i][zh?'zh':'en']
  const mode=k=>k==='city'?t('经营','City'):t('战略','War')
  const fog=k=>({all:t('全迷雾','Full fog'),partial:t('局部迷雾','Partial fog'),off:t('无雾','Clear')})[k]
  const victory=k=>k==='leaders'?t('击败领主','Defeat lords'):t('全歼','Eliminate')
  const budget=k=>k==='open'?t('不限次','Uncapped'):k.replace('+',' / ')
  const size=k=>k===3?'33 × 25':'41 × 31'
  const outcome=k=>({win:t('胜','Win'),loss:t('负','Loss'),draw:t('平','Draw')})[k]
  const ratio=(a,b,percent=false)=>b?Number((a/b*(percent?100:1)).toFixed(2))+(percent?'%':''):'—'
  const all=()=>games.filter(g=>g.sides===sides)
  function intro(){
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 指挥评测','Mistvale · AI evaluation')
    $('scope').textContent=t('V12.2 挑战 V11','V12.2 vs V11')+' · '+count(games)
    $('language').textContent=t('English','中文')
    $('nav').setAttribute('aria-label',t('参赛方数','Army count'))
    for(const button of $('nav').children){
      const n=Number(button.value),rows=games.filter(g=>g.sides===n)
      const [a,b]=tally(rows)
      button.setAttribute('aria-pressed',String(sides===n))
      button.innerHTML='<b>'+sideName(n)+'</b><small>'+count(rows)+'</small><span>'+
        'V12.2 '+ratio(a.wins,a.entries,true)+'<br>V11 '+ratio(b.wins,b.entries,true)+'</span>'
    }
    $('about').textContent=t('上方列出各组全部对局的每席胜率。每局仅一席使用 V12.2，其余席位各由 V11 独立指挥，各方互为敌军。每图轮换所有席位。',
      'The cards show per-seat win rates before filtering. V12.2 commands one army per game. V11 controls every other army independently. All armies are rivals. V12.2 plays each seat once per map.')
    $('rules').textContent=t('怎样读这份战报','How to read the report')
    $('scoring').textContent=t('每席胜率等于胜局数除以该版本的参赛席次。四方局中，V12.2 计一席，V11 计三席。如果 V11 一方取胜，另两席 V11 仍计负。平局时各席均计平，计入分母。全歼局失去领主后，所有阵营使用相同的残军控制器。经营图还须达成建筑和工程目标。',
      'Win rate divides wins by all seats played by that version. In a four-way game V12.2 has one entry and V11 has three. A V11 victory also gives V11 two losses. In a draw, every seat records a draw and counts toward the denominator. In elimination games, all seats use the same controller after losing their lord. City maps also require the specified buildings and project.')
    $('limits').textContent=t('限额依次表示每回合城镇操作和交易的上限。一次交易也占一次城镇操作。座次从 1 开始。筛选座次、种族或结果时，以 V12.2 为准。同图各席共享开局条件，少量对局的胜率可能波动较大。',
      'Limits give town actions and trades per turn. A trade also uses a town action. Seats start at 1. Seat, faction and outcome filters refer to V12.2. Games on one map share an opening. Small samples can vary widely.')
    $('reset').textContent=t('重置筛选','Reset filters')
    $('mapTitle').textContent=t('逐图记录','Map results')
    $('hint').textContent=t('每行一局。赛果以 V12.2 为准，阵亡按座次排列。','One game per row. Results refer to V12.2. Deaths follow seat order.')
    $('empty').textContent=t('没有符合条件的对局，请调整筛选。','No games match. Try a wider selection.')
    $('foot').textContent=t('雾河战记 · 离线战报','Mistvale · Offline results')
    $('top').textContent=t('返回顶部 ↑','Back to top ↑')
    if(balanced){
      $('extra').textContent=t('另测 90 张双限额地图 · 同种族对照','90 additional single-action maps · Faction comparison')
      $('sample').textContent=t('六个种族两两配对，每组 6 张新图。同图换边，两个版本各指挥每个种族 30 局。下表按胜、平、负排列，不受主测试筛选影响。',
        'Six extra maps per faction pairing, with both seats played. Each version commands each faction 30 times. The table shows wins, draws and losses independently of the main filters.')
      $('raceTitle').textContent=t('种族','Faction')
      $('breakdown').innerHTML=balanced.map((row,i)=>'<tr><th scope="row">'+
        (i===6?t('合计','Total'):clan(i))+'</th>'+row.map(counts=>'<td>'+counts.join(' / ')+'</td>').join('')+'</tr>').join('')
    }
    filters()
    render()
  }
  function filters(){
    const list=all()
    function menu(id,label,name){
      const values=[...new Set(list.map(g=>g[id]))].sort()
      return '<label>'+label+'<select id="'+id+'"><option value="">'+t('全部','All')+'</option>'+
        values.map(k=>'<option value="'+k+'"'+(String(k)===fields[sides][id]?' selected':'')+'>'+name(k)+'</option>').join('')+'</select></label>'
    }
    $('filters').innerHTML=menu('fog',t('迷雾','Visibility'),fog)+menu('mode',t('玩法','Mode'),mode)+
      menu('victory',t('胜利目标','Objective'),victory)+menu('budget',t('城镇 / 交易','Town / trade'),budget)+
      menu('seat',t('V12.2 座次','V12.2 seat'),seat)+menu('race',t('V12.2 种族','V12.2 faction'),clan)+
      menu('size',t('地图尺寸','Map size'),size)+menu('outcome',t('V12.2 赛果','V12.2 result'),outcome)
  }
  function panel({entries,wins,draws,losses,deaths,lossless},i){
    const stats=[[t('参赛席次','Entries'),entries],[t('每席阵亡','Deaths / seat'),ratio(deaths,entries)],
      [t('零阵亡胜局','Lossless wins'),lossless]]
    return '<section class="panel"><div class="line"><b>'+teams[i]+'</b><strong><small>'+t('每席胜率 ','Per-seat win rate ')+
      '</small>'+ratio(wins,entries,true)+'</strong></div><div class="bar" aria-hidden="true"><i style="width:'+
      (entries?wins/entries*100:0)+'%"></i></div><div class="score"><span class="win">'+t(wins+' 胜','Wins '+wins)+
      '</span><span class="draw">'+t(draws+' 平','Draws '+draws)+'</span><span class="loss">'+t(losses+' 负','Losses '+losses)+
      '</span></div><dl>'+stats.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl></section>'
  }
  function row(g){
    return '<div class="match"><strong>'+seat(g.seat)+' · '+clan(g.race)+'</strong><b class="'+g.outcome+'">'+
      outcome(g.outcome)+'</b><span>'+(g.winner===null?(g.timeout?t('超时','Timeout'):'—'):
        '<small>'+t('胜者','Winner')+'</small>'+seat(g.winner))+'</span><span><small>'+t('回合','Rounds')+'</small>'+
      g.rounds+'</span><span><small>'+t('阵亡','Deaths')+'</small>'+g.losses.join(' / ')+'</span></div>'
  }
  function render(){
    const criteria=Object.entries(fields[sides])
    const list=all().filter(g=>criteria.every(([k,v])=>!v||String(g[k])===v))
    $('count').textContent=sideName(sides)+' · '+count(list)
    $('scoreboard').innerHTML=tally(list).map(panel).join('')
    $('empty').hidden=!!list.length
    const maps=new Map()
    for(const g of list){
      if(!maps.has(g.seed))maps.set(g.seed,[])
      maps.get(g.seed).push(g)
    }
    $('maps').innerHTML=[...maps.values()].map(rows=>{
      const g=rows[0]
      return '<article><div class="meta"><b>'+mode(g.mode)+' · '+victory(g.victory)+'</b><span>'+fog(g.fog)+
        '</span><span>'+size(g.size)+'</span><span>'+t('城镇 / 交易 ','Town / trade ')+budget(g.budget)+
        '</span><code>'+t('种子 ','Seed ')+g.seed+'</code></div>'+rows.map(row).join('')+'</article>'
    }).join('')
  }
  $('language').onclick=()=>{zh=!zh;intro()}
  $('nav').onclick=e=>{
    const button=e.target.closest('button')
    if(button){sides=Number(button.value);intro()}
  }
  $('filters').onchange=e=>{fields[sides][e.target.id]=e.target.value;render()}
  $('reset').onclick=()=>{fields[sides]={};filters();render()}
  intro()
}

export function paired(records){
  const {games}=JSON.parse(records)
  assert.equal(games.length,180)
  const result=Array.from({length:7},()=>[[0,0,0],[0,0,0]])
  const seeds=new Set()
  for(let i=0;i<games.length;i+=2){
    const a=games[i],b=games[i+1]
    assert.deepEqual([a.seat,b.seat],[0,1])
    assert.deepEqual(a.config,b.config)
    assert.deepEqual(a.config.townLimits,{actions:1,trade:1})
    assert.ok(!seeds.has(a.config.seed))
    seeds.add(a.config.seed)
    const {race,opponent}=a.config
    for(const row of [a,b]){
      const winner=row.result.winner
      assert.ok([null,0,1].includes(winner))
      for(const j of [0,1]){
        const team=+(row.seat!==j),column=winner===null?1:winner===j?0:2
        const clan=j?opponent:race
        assert.ok(index(clan,6))
        result[clan][team][column]++
        result[6][team][column]++
      }
    }
  }
  for(const row of result.slice(0,6))for(const counts of row)
    assert.equal(counts.reduce((a,b)=>a+b,0),30)
  return result
}

export function page(duel,melee,extra){
  const games=extract('duel',duel).concat(extract('melee',melee))
  const json=value=>JSON.stringify(value).replaceAll('<','\\u003c')
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="duel-sha256" content="${sha(duel)}">
<meta name="melee-sha256" content="${sha(melee)}">
<title>雾河战记 · 指挥评测</title>
<style>${css}
table{width:100%;border-collapse:collapse;font-size:clamp(12px,3vw,15px);font-variant-numeric:tabular-nums}
th,td{padding:8px 2px;text-align:center;border-top:1px solid #52626b}
th:first-child{text-align:left}tbody tr:last-child{color:#ffe4a3;font-weight:bold}
</style>
</head>
<body>
<main id="start">
<header>
  <img alt="" src="data:image/svg+xml;base64,${crest}">
  <div><h1 id="title"></h1><small id="scope"></small></div>
  <button id="language"></button>
</header>
<nav id="nav"><button value="2"></button><button value="3"></button><button value="4"></button></nav>
<p id="about"></p>
<details><summary id="rules"></summary><p id="scoring"></p><p id="limits"></p></details>
${extra?'<details><summary id="extra"></summary><p id="sample"></p><table><thead><tr><th id="raceTitle"></th><th>V12.2</th><th>V11</th></tr></thead><tbody id="breakdown"></tbody></table></details>':''}
<div id="filters"></div>
<div class="line"><h2 id="count" aria-live="polite"></h2><button id="reset"></button></div>
<div id="scoreboard"></div>
<div class="line"><h2 id="mapTitle"></h2><p class="note" id="hint"></p></div>
<section id="maps" aria-labelledby="mapTitle"></section>
<p id="empty" hidden></p>
<footer><span id="foot"></span><a href="#start" id="top"></a></footer>
</main>
<script>(${dashboard.toString()})(${json(games)},${json(clans)},${tally.toString()},${extra?json(paired(extra)):'null'})</script>
</body>
</html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const [mode,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&['--write','--verify'].includes(mode),'Use --write or --verify')
  const html=page(...labels.map(name=>src(new URL(name+'-test.jsonl',dir))),src(new URL('balanced.json',dir)))
  const file='Mistvale-V12.2.html'
  output(new URL('../release/'+file,import.meta.url),html,mode)
  console.log(mode,file,sha(html))
}
