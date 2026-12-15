// node scripts/report-mistvale-v12c.mjs --write | --verify
import assert from 'node:assert/strict'
import {dir,schedule} from './mistvale-v12c-maps.mjs'
import {output,sha,src} from './mistvale-parallel.mjs'
import '../games/mistvale/units.js'

const clans=globalThis.MV.clans.map(c=>c.name)
const index=(n,length)=>Number.isSafeInteger(n)&&n>=0&&n<length

// Check both panels independently before joining them. Seat order in the
// JSONL files is immaterial. The baseline is a subset of the test fixtures.
function records(split,text){
  const key=({pool,config,seat})=>[pool,config.seed,seat].join('/')
  const expected=new Map(schedule(split).map(g=>[key(g),g]))
  const games=new Map()
  for(const line of text.trimEnd().split('\n')){
    const row=JSON.parse(line),id=key(row)
    const {config,seat,result,openingHash,terrainHash}=row
    const match=expected.get(id)
    assert.ok(match,split+' unknown or duplicate seat '+id)
    expected.delete(id)
    assert.equal(row.i,match.i,'Invalid map number '+id)
    assert.deepEqual(config,match.config,'Changed opening '+id)
    const sides=config.sides??2
    assert.ok(index(seat,sides)&&[2,3,4].includes(sides),'Invalid army count '+id)
    const {winner,losses,rounds,reason}=result
    assert.ok(winner===null||index(winner,sides),'Invalid winner '+id)
    assert.equal(winner===null,reason==='timeout'||reason==='draw','Inconsistent result '+id)
    assert.ok(Number.isSafeInteger(rounds)&&rounds>0,'Invalid round '+id)
    assert.ok(Array.isArray(losses)&&losses.length===sides&&losses.every(n=>Number.isSafeInteger(n)&&n>=0),
      'Invalid casualty counts '+id)
    games.set(id,{config,seat,winner,losses,rounds,timeout:reason==='timeout',openingHash,terrainHash})
  }
  assert.equal(expected.size,0,'Missing '+split+' games')
  return games
}

export function extract(test,baseline){
  const current=records('test',test),previous=records('baseline',baseline),games=[]
  for(const [id,{config,seat,winner,losses,rounds,timeout,openingHash,terrainHash}] of current){
    const {seed,sides=2,fog,size,mode='war',victory='leaders',townLimits:t}=config
    const races=config.races??[config.race,config.opponent]
    assert.ok(races.length===sides&&races.every(i=>index(i,clans.length)),'Invalid factions '+id)
    const prior=previous.get(id)
    if(prior){
      assert.deepEqual(config,prior.config,'Unmatched baseline opening '+id)
      assert.equal(openingHash,prior.openingHash,'Different starting positions '+id)
      assert.equal(terrainHash,prior.terrainHash,'Different terrain '+id)
      previous.delete(id)
    }
    // Keep strategy names, scores and traces out of the offline file.
    games.push({seed,sides,fog,size,mode,victory,budget:t?t.actions+'+'+t.trade:'open',
      seat,race:races[seat],races,winner,losses,rounds,timeout,
      outcome:winner===null?'draw':winner===seat?'win':'loss',
      ...(prior?{prior:{winner:prior.winner,losses:prior.losses}}:{})})
  }
  assert.equal(previous.size,0,'Unmatched baseline seats')
  return games.sort((a,b)=>a.seed-b.seed||a.seat-b.seat)
}

// In a V11 comparison every opposing seat counts once. For a matched
// comparison only the challenger's seat in each of the two runs counts.
export function tally(games,paired=false,race=null){
  const teams=[0,1].map(()=>({entries:0,wins:0,draws:0,losses:0,deaths:0,lossless:0}))
  function record(t,{winner,losses},seat){
    ++t.entries
    t.deaths+=losses[seat]
    if(winner===null)++t.draws
    else if(winner!==seat)++t.losses
    else{
      ++t.wins
      if(!losses[seat])++t.lossless
    }
  }
  for(const g of games){
    if(paired&&!g.prior)continue
    if(race===null||g.race===race){
      record(teams[0],g,g.seat)
      if(paired)record(teams[1],g.prior,g.seat)
    }
    if(!paired)g.races.forEach((r,i)=>{
      if(i!==g.seat&&(race===null||race===r))record(teams[1],g,i)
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

function dashboard(games,clans,tally,extra){
  const $=id=>document.getElementById(id)
  const fields={2:{},3:{},4:{}}
  let zh=true,sides=2,paired=false
  const t=(cn,en)=>zh?cn:en
  const teams=['V12.3','V11']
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
  const size=k=>{const n=k+Math.max(0,k-2);return (17+4*n)+' × '+(13+3*n)}
  const outcome=k=>({win:t('胜','Win'),loss:t('负','Loss'),draw:t('平','Draw')})[k]
  const ratio=(a,b,percent=false)=>b?Number((a/b*(percent?100:1)).toFixed(2))+(percent?'%':''):'—'
  const all=()=>games.filter(g=>g.sides===sides)
  function intro(){
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 指挥评测','Mistvale · AI evaluation')
    $('scope').textContent=t('V12.3 挑战 V11','V12.3 vs V11')+' · '+count(games)
    $('language').textContent=t('English','中文')
    $('nav').setAttribute('aria-label',t('参赛方数','Army count'))
    for(const button of $('nav').children){
      const n=Number(button.value),rows=games.filter(g=>g.sides===n)
      const [a,b]=tally(rows)
      button.setAttribute('aria-pressed',String(sides===n))
      button.innerHTML='<b>'+sideName(n)+'</b><small>'+count(rows)+'</small><span>'+
        'V12.3 '+ratio(a.wins,a.entries,true)+'<br>V11 '+ratio(b.wins,b.entries,true)+'</span>'
    }
    $('about').textContent=t('上方列出各组全部对局的每席胜率。每局仅一席使用 V12.3，其余席位各由 V11 独立指挥，各方互为敌军。每图轮换所有席位。',
      'The cards show per-seat win rates before filtering. V12.3 commands one army per game. V11 controls every other army independently. All armies are rivals. V12.3 plays each seat once per map.')
    $('rules').textContent=t('怎样读这份战报','How to read the report')
    if(extra){
      const {duel,coast}=extra
      $('seaTitle').textContent=t('海族双人专项 · 兵种调整和指挥各带来多少胜局','Tidekin duels · Balance and controller effects')
      $('seaNote').textContent=t('首批 40 张图触发了补训。后两组使用另外 80 张新图，其中部分为全迷雾。每张图两版各指挥海族一次，对方均为 V11。下表列出胜局数，独立于下方筛选。新图未并入上方总数。',
        'The first 40 maps prompted further training. The new set has 80 separate maps, including the full-fog subset. Both versions command Tidekin against V11. These win counts ignore filters. The new maps are separate from the headline totals.')
      const line=(label,a,b)=>'<tr><th scope="row">'+label+'</th><td>'+a.wins+' / '+a.games+'</td><td>'+b.wins+' / '+b.games+'</td></tr>'
      $('seaRows').innerHTML='<thead><tr><th>'+t('海族开局','Tidekin')+'</th><th>V12.2</th><th>V12.3</th></tr></thead><tbody>'+
        line(t('首批 · 原规则','First · old rules'),duel.old12b,duel.old12c)+
        line(t('首批 · 新规则','First · new rules'),duel.new12b,duel.new12c)+
        line(t('新图 · 新规则','New · new rules'),coast.all.v12b,coast.all.v12c)+
        line(t('新图 · 全雾','New · full fog'),coast.full.v12b,coast.full.v12c)+
        line(t('新图 · 限额 1 / 1','New · caps 1 / 1'),coast.one.v12b,coast.one.v12c)+'</tbody>'
      $('seaStats').hidden=false
    }
    $('scoring').textContent=t('每席胜率等于胜局数除以该版本的参赛席次。四方局中，V12.3 计一席，V11 计三席。如果 V11 一方取胜，另两席 V11 仍计负。平局时各席均计平，计入分母。全歼局失去领主后，所有阵营使用相同的残军控制器。经营图还须达成建筑和工程目标。',
      'Win rate divides wins by all seats played by that version. In a four-way game V12.3 has one entry and V11 has three. A V11 victory also gives V11 two losses. In a draw, every seat records a draw and counts toward the denominator. In elimination games, all seats use the same controller after losing their lord. City maps also require the specified buildings and project.')
    $('limits').textContent=t('限额依次表示每回合城镇操作和交易的上限。一次交易也占一次城镇操作。座次从 1 开始。筛选座次、种族或结果时，以 V12.3 为准。同图各席共享开局条件，少量对局的胜率可能波动较大。',
      'Limits give town actions and trades per turn. A trade also uses a town action. Seats start at 1. Seat, faction and outcome filters refer to V12.3. Games on one map share an opening. Small samples can vary widely.')
    $('reset').textContent=t('重置筛选','Reset filters')
    $('mapTitle').textContent=t('逐图记录','Map results')
    $('empty').textContent=t('没有符合条件的对局，请调整筛选。','No games match. Try a wider selection.')
    $('foot').textContent=t('雾河战记 · 离线战报','Mistvale · Offline results')
    $('top').textContent=t('返回顶部 ↑','Back to top ↑')
    $('analysis').textContent=t('分组比较','Breakdowns')
    $('direct').textContent=t('对阵 V11','Against V11')
    $('paired').textContent=t('同图对比 V12.2','Matched vs V12.2')
    $('byRace').textContent=t('同种族胜率','Win rates by faction')
    $('byScenario').textContent=t('场景胜率','Win rates by scenario')
    $('scopeNote').textContent=t('分组比较只应用地图条件，保留所有座次、种族和赛果。括号内为胜局数 / 参赛席次。差值为 V12.3 领先的百分点。各场景可能重叠。',
      'Breakdowns use map filters only. All seats, factions and results count. Parentheses show wins / entries. The gap is the V12.3 lead in percentage points. Scenarios may overlap.')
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
      menu('seat',t('V12.3 座次','V12.3 seat'),seat)+menu('race',t('V12.3 种族','V12.3 faction'),clan)+
      menu('size',t('地图尺寸','Map size'),size)+menu('outcome',t('V12.3 赛果','V12.3 result'),outcome)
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
    const old=paired&&g.prior?(g.prior.winner===null?'draw':g.prior.winner===g.seat?'win':'loss'):null
    return '<div class="match"><strong>'+seat(g.seat)+' · '+clan(g.race)+'</strong><b class="'+g.outcome+'">'+
      (old?'<span class="'+old+'">'+outcome(old)+'</span> → ':'')+outcome(g.outcome)+
      '</b><span>'+(g.winner===null?(g.timeout?t('超时','Timeout'):'—'):
        '<small>'+t('胜者','Winner')+'</small>'+seat(g.winner))+'</span><span><small>'+t('回合','Rounds')+'</small>'+
      g.rounds+'</span><span><small>'+t('阵亡','Deaths')+'</small>'+g.losses.join(' / ')+'</span></div>'
  }
  function compare(rows){
    const relevant=paired?rows.filter(g=>g.prior):rows
    $('hint').textContent=paired?
      t('配对赛果按 V12.2 → V12.3 排列。其余数据为 V12.3 对局，阵亡按座次排列。',
        'Paired outcomes run from V12.2 → V12.3. Other figures describe the V12.3 game, with deaths in seat order.'):
      t('每行一局。赛果以 V12.3 为准，阵亡按座次排列。','One game per row. Results refer to V12.3. Deaths follow seat order.')
    $('direct').setAttribute('aria-pressed',String(!paired))
    $('paired').setAttribute('aria-pressed',String(paired))
    $('pairNote').textContent=paired?
      t('两版在相同兵种平衡下分别对阵 V11。仅比较地图、种子和座次都相同的复测对局，每版 '+count(relevant)+'。',
        'Both versions faced V11 under the same unit balance. Only matching maps, seeds and seats count. Each version played '+count(relevant)+'.'):
      t('按每一席实际指挥的种族统计，V11 各席单独计入。共 '+count(relevant)+'。',
        'Each seat counts under its own faction, including every V11 army. '+count(relevant)+'.')
    function line(name,pair){
      const [a,b]=pair
      const delta=a.entries&&b.entries?Number(((a.wins/a.entries-b.wins/b.entries)*100).toFixed(2)):null
      const text=delta===null?'—':(delta>0?'+':'')+delta
      return '<tr><th scope="row">'+name+'</th>'+pair.map(r=>'<td>'+ratio(r.wins,r.entries,true)+
        '<small>('+r.wins+' / '+r.entries+')</small></td>').join('')+'<td class="'+
        (delta>0?'win':delta<0?'loss':'draw')+'">'+text+'</td></tr>'
    }
    const table=(name,body)=>'<thead><tr><th scope="col">'+name+'</th><th scope="col">V12.3</th><th scope="col">'+
      (paired?'V12.2':'V11')+'</th><th scope="col">'+t('差值','Gap')+'</th></tr></thead><tbody>'+body+
      line(t('全部','All'),tally(relevant,paired))+'</tbody>'
    $('breakdown').innerHTML=table(t('种族','Faction'),clans.map((_,i)=>line(clan(i),tally(relevant,paired,i))).join(''))
    const conditions=[
      [fog('all'),g=>g.fog==='all'],
      [t('局部或无雾','Partial or clear'),g=>g.fog!=='all'],
      [t('双限额 1 / 1','Caps 1 / 1'),g=>g.budget==='1+1'],
      [t('全雾 1 / 1','Full fog 1 / 1'),g=>g.fog==='all'&&g.budget==='1+1'],
      [mode('war'),g=>g.mode==='war'],
      [mode('city'),g=>g.mode==='city'],
      [victory('leaders'),g=>g.victory==='leaders'],
      [victory('eliminate'),g=>g.victory==='eliminate'],
      [t('经营全歼','City elimination'),g=>g.mode==='city'&&g.victory==='eliminate'],
      [t('全雾经营全歼','Full fog city elimination'),g=>g.fog==='all'&&g.mode==='city'&&g.victory==='eliminate']
    ]
    $('scenarios').innerHTML=table(t('场景','Scenario'),conditions.filter(([,ok])=>relevant.some(ok))
      .map(([name,ok])=>line(name,tally(relevant.filter(ok),paired))).join(''))
  }
  function render(){
    const criteria=Object.entries(fields[sides])
    const mapsOnly=criteria.filter(([k])=>!['seat','race','outcome'].includes(k))
    const matches=(g,items)=>items.every(([k,v])=>!v||String(g[k])===v)
    const openings=all().filter(g=>matches(g,mapsOnly))
    const list=openings.filter(g=>matches(g,criteria))
    $('count').textContent=sideName(sides)+' · '+count(list)
    $('scoreboard').innerHTML=tally(list).map(panel).join('')
    compare(openings)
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
        '</span><code>'+t('种子 ','Seed ')+g.seed+'</code><span class="roster">'+
        g.races.map((r,i)=>(i+1)+' '+clan(r)).join(' · ')+'</span></div>'+rows.map(row).join('')+'</article>'
    }).join('')
  }
  $('language').onclick=()=>{zh=!zh;intro()}
  $('direct').onclick=()=>{paired=false;render()}
  $('paired').onclick=()=>{paired=true;render()}
  $('nav').onclick=e=>{
    const button=e.target.closest('button')
    if(button){sides=Number(button.value);intro()}
  }
  $('filters').onchange=e=>{fields[sides][e.target.id]=e.target.value;render()}
  $('reset').onclick=()=>{fields[sides]={};filters();render()}
  intro()
}

export function page(test,baseline,extra=null){
  const games=extract(test,baseline)
  const json=value=>JSON.stringify(value).replaceAll('<','\\u003c')
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="test-sha256" content="${sha(test)}">
<meta name="baseline-sha256" content="${sha(baseline)}">
<title>雾河战记 · 指挥评测</title>
<style>${css}
.roster{flex-basis:100%;color:var(--mist)}
.switch{display:flex;flex-wrap:wrap;gap:6px}.switch button{font-size:14px}
#pairNote{color:#d8eaf2;font-size:14px}
#tables{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px}
#tables summary{min-height:42px;font-size:16px}
#tables details{padding:4px 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:clamp(12px,3vw,15px);color:#eff6f9}
th,td{padding:6px 2px;text-align:center;border-top:1px solid var(--line)}
td small{display:block;font-size:clamp(11px,2.4vw,12px)}
th:first-child{width:30%;text-align:left}th:last-child{width:19%}
tbody tr:last-child{color:#ffe4a3;font-weight:bold}
@media(max-width:860px){#tables{grid-template-columns:1fr;gap:8px}}
@media(max-width:440px){
#tables details{padding:1px 7px}#tables summary{font-size:15px}
.switch{width:100%}.switch button{flex:1;padding:5px;font-size:13px}
}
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
<details id="seaStats" hidden><summary id="seaTitle"></summary><p id="seaNote"></p><table id="seaRows" aria-labelledby="seaTitle"></table></details>
<div id="filters"></div>
<div class="line"><h2 id="count" aria-live="polite"></h2><button id="reset"></button></div>
<div id="scoreboard"></div>
<div class="line"><h2 id="analysis"></h2>
  <div class="switch" role="group" aria-labelledby="analysis"><button id="direct"></button><button id="paired"></button></div>
</div>
<p id="pairNote" aria-live="polite"></p>
<p id="scopeNote" class="note"></p>
<div id="tables">
  <details open><summary id="byRace"></summary><table id="breakdown" aria-labelledby="byRace"></table></details>
  <details open><summary id="byScenario"></summary><table id="scenarios" aria-labelledby="byScenario"></table></details>
</div>
<div class="line"><h2 id="mapTitle"></h2><p class="note" id="hint"></p></div>
<section id="maps" aria-labelledby="mapTitle"></section>
<p id="empty" hidden></p>
<footer><span id="foot"></span><a href="#start" id="top"></a></footer>
</main>
<script>(${dashboard.toString()})(${json(games)},${json(clans)},${tally.toString()},${json(extra)})</script>
</body>
</html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const [mode,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&['--write','--verify'].includes(mode),'Use --write or --verify')
  const duel=JSON.parse(src(new URL('tidekin.json',dir))).duel
  const coast=JSON.parse(src(new URL('coast.json',dir)))
  const html=page(src(new URL('test.jsonl',dir)),src(new URL('baseline.jsonl',dir)),{duel,coast})
  const file='Mistvale-V12.3.html'
  output(new URL('../release/'+file,import.meta.url),html,mode)
  console.log(mode,file,sha(html))
}
