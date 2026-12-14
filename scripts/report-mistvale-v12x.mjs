// node scripts/report-mistvale-v12x.mjs --write | --verify
// Summarize the two frozen panels independently. Only publish observable
// game results, not strategies, model inputs or controller traces.
import assert from 'node:assert/strict'
import {output,sha,src} from './mistvale-parallel.mjs'
import '../games/mistvale/units.js'

const versions=['v12x','v11']
const sum=(xs,fn)=>xs.reduce((a,x)=>a+Number(fn(x)),0)
const integer=n=>Number.isSafeInteger(n)&&n>=0
const clans=globalThis.MV.clans.map(c=>c.name)

const metrics=o=>[o.town,o.trades,o.build+o.upgrade,o.craft,o.train,o.recruit]
function duelEconomy(turns){
  const ops={town:0,trades:0,build:0,upgrade:0,craft:0,train:0,recruit:0}
  for(const t of turns)for(const a of t.actions){
    if(a.kind==='economy'){
      ops.town++
      if(['buy','sell'].includes(a.op))ops.trades++
      if(['build','upgrade','capital','heritage','fortify'].includes(a.op))ops.build++
      if(a.op==='train'||a.op==='craft')ops[a.op]++
    }else if(a.kind==='learn'||a.kind==='levelHero'&&a.method!=='xp'){
      ops.town++;ops.train++
    }else if(a.kind==='domain'){
      ops.town++;ops.upgrade++
    }else if(a.kind==='hireHero'||a.kind==='recruit')ops.recruit++
  }
  return metrics(ops)
}
function duelTrial({config:c,seat,blue,red,result:r,turns}){
  assert.ok([0,1].includes(seat)&&[0,1,null].includes(r.winner))
  assert.equal(r.winner===null,r.reason==='timeout')
  assert.deepEqual([blue,red],seat?['v11','v12x']:versions)
  assert.ok(integer(c.opponent)&&clans[c.opponent])
  const races=seat?[c.opponent,c.race]:[c.race,c.opponent]
  const teams=[seat,1-seat].map(side=>{
    const own=turns.filter(t=>t.side===side)
    return {rounds:r.rounds,dead:r.losses[side],turns:own.length,ops:duelEconomy(own),
      outcome:r.winner===null?1:r.winner===side?0:2,timeout:r.winner===null}
  })
  return {seat,races,teams}
}
function wideTrial(rows){
  assert.equal(rows[0].openingSHA256,rows[1].openingSHA256)
  const teams=versions.map(v=>{
    const g=rows.find(r=>r.policy===v).game
    return {rounds:g.rounds,dead:g.casualties,turns:g.turns,ops:metrics(g.ops),
      outcome:g.won?0:2,timeout:g.reason==='timeout',decisive:g.decisive}
  })
  return {teams,races:[rows[0].config.race]}
}
function checkTotals(maps,report,duel){
  const trials=maps.flatMap(m=>m.trials)
  for(const [index,version] of versions.entries()){
    const games=trials.map(t=>t.teams[index])
    const counts=[0,1,2].map(i=>sum(games,g=>g.outcome===i))
    const record=duel?report.overall:report.scores[version]
    assert.equal(games.length,record.n)
    if(duel){
      const expected=[record.wins,record.draws,record.losses]
      assert.deepEqual(counts,index?expected.reverse():expected)
    }else{
      assert.deepEqual(counts,[record.wins,0,record.losses])
      assert.equal(sum(games,g=>g.decisive),record.decisive)
    }
    assert.equal(sum(games,g=>g.timeout),record.timeouts)
    const stats=duel?record[version]:record
    assert.equal(sum(games,g=>g.dead),stats.casualties)
    const econ=duel?stats.economy:stats.conversion
    assert.equal(sum(games,g=>g.turns),econ.turns)
    const expected=metrics(econ)
    for(const [i,n] of expected.entries())assert.equal(sum(games,g=>g.ops[i]),n)
  }
}
function extract({report,records},panel){
  const duel=panel==='duel'
  assert.equal(report.schema,1)
  assert.equal(report.panel,panel)
  assert.equal(report.timeout,duel?'draw':'loss')
  assert.equal(report.opponent,duel?'v11':'ordinary')
  assert.equal(report.recordsSHA256,sha(records),panel+' log and report do not match')
  const rows=records.trimEnd().split('\n').map(JSON.parse)
  assert.equal(rows.length,report.games)
  const maps=[]
  for(const pair of Object.values(Object.groupBy(rows,r=>r.config.seed))){
    assert.equal(pair.length,2)
    const [{config:c,w,h,limit},other]=pair
    assert.deepEqual(c,other.config)
    assert.deepEqual([w,h,limit],[other.w,other.h,other.limit])
    assert.deepEqual(pair[0].mapSHA256,other.mapSHA256)
    const {seed,race,richness,fog,sides=2,mode='war',victory='leaders',townLimits}=c
    const actions=townLimits?.actions??0,trade=townLimits?.trade??0
    assert.ok([w,h,limit,seed,race,richness,actions,trade].every(integer))
    assert.ok(clans[race]&&['all','off','partial'].includes(fog))
    assert.ok([2,3,4].includes(sides)&&['war','city'].includes(mode)&&['leaders','eliminate'].includes(victory))
    if(duel)assert.deepEqual(pair.map(r=>r.seat),[0,1])
    const trials=duel?pair.map(duelTrial):[wideTrial(pair)]
    for(const {teams} of trials)for(const team of teams){
      assert.ok(integer(team.dead)&&integer(team.turns)&&team.turns>0)
      assert.ok(integer(team.rounds)&&team.rounds>=team.turns&&team.rounds<=limit)
    }
    const budget=actions||trade?actions+'+'+trade:'open'
    maps.push({w,h,limit,seed,fog,richness,sides,mode,victory,budget,trials})
  }
  assert.equal(maps.length,report.maps)
  assert.equal(maps.length*2,report.games)
  checkTotals(maps,report,duel)
  return maps.sort((a,b)=>a.seed-b.seed)
}


const css=String.raw`
:root{color-scheme:dark;--gold:#f4d49b;--quiet:#afc3cc;--text:#e5eff2;--edge:#39505f;--navy:#142735;--blue:#96cbf6;--aqua:#7de5c5;--return:#ffad97}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse 75% 470px at 30% 0,#1c4050,transparent),#0d1924;color:var(--text);font:15px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main{width:min(1100px,93%);margin:auto;padding:24px 0 48px}
header,footer,.line,.meta,.top{display:flex;align-items:center;gap:10px}
main>header{margin-bottom:20px}header img{width:55px}header div{flex:1}
h1,h2,p{margin:0}h1,h2{font-family:Georgia,"Songti SC",serif;font-weight:650;color:#ffedc9}
h1{font-size:clamp(20px,4vw,30px);line-height:1.25}h2{font-size:21px}
small,label,details,.note,footer{font-size:13px;color:var(--quiet)}
button,select{font:inherit;cursor:pointer;border:1px solid var(--edge);border-radius:7px;padding:8px 12px;background:#192d3b;color:var(--text);min-height:42px}
button:hover,select:hover,article:focus-within{border-color:#8db0c1}
:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
nav,#scoreboard{display:grid;grid-template-columns:1fr 1fr;gap:12px}
nav button{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;padding:12px 16px;text-align:left}
nav b{font-size:17px}
[aria-pressed=true]{border-color:var(--gold);color:var(--gold);background:linear-gradient(135deg,#354646,#203243);box-shadow:inset 0 2px var(--gold)}
#about{margin:10px 0 5px;color:#c3d6db;font-size:14px}
summary{cursor:pointer;color:var(--gold);font-size:14px;padding:6px 0}
details p{margin:4px 0 8px;max-width:90ch}
#filters{display:grid;grid-template-columns:repeat(6,1fr);gap:10px 12px;padding:15px 0;margin:8px 0;border-block:1px solid var(--edge)}
select{display:block;width:100%;margin-top:4px;font-size:15px;padding:6px 8px}
.top,footer{justify-content:space-between;flex-wrap:wrap}
.top{margin:14px 0 10px}
#reset{font-size:14px;background:none;color:var(--gold)}
.panel,article{border:1px solid var(--edge);background:var(--navy);border-radius:10px}
.panel{padding:16px 19px}
.line{justify-content:space-between;flex-wrap:wrap}
.line strong{font-size:27px;line-height:1.2}
.line b{color:var(--blue);font-size:20px} .panel:first-child .line b{color:var(--gold)}
.bar{display:flex;gap:2px;overflow:hidden;height:7px;border-radius:3px;background:#293e4c;margin:12px 0}
.bar i{background:currentColor}
.win{color:var(--aqua)}.loss{color:var(--return)}.draw{color:#cad5e1}
.score{display:flex;gap:6px 18px;flex-wrap:wrap}
.score b{font-weight:600}
dl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px 12px;margin:14px 0 0;border-top:1px solid var(--edge);padding-top:10px}
dt{font-size:13px;color:var(--quiet)}dd{margin:0;font-size:17px}
#supply{background:#162732;padding:4px 14px;border-radius:7px;margin-top:12px}
table{border-collapse:collapse;width:100%;margin:8px 0}
th,td{padding:5px;text-align:right;color:var(--text)}
th:first-child{text-align:left;font-weight:500;color:var(--quiet)}
tr+tr{border-top:1px solid #2a3f4d}
#maps{display:grid;gap:10px}
article{overflow:hidden}
.meta{gap:4px 18px;background:#203847;flex-wrap:wrap;font-size:13px;color:#d0e0e6;padding:8px 16px}
.meta b{color:var(--gold);font-size:15px}.meta code{margin-left:auto;color:var(--quiet)}
.match{display:grid;grid-template-columns:1.3fr 3.2fr 1.2fr 1.4fr 1.5fr;align-items:center;gap:5px 12px;padding:11px 16px}
.match+.match{border-top:1px solid #2c404e}
.match strong{font-size:14px;color:var(--blue)}.match:first-of-type strong{color:var(--gold)}
.match small{margin-right:6px}.match span:nth-last-child(-n+2){text-align:right}
#empty{padding:25px 0;text-align:center}
footer{padding-top:16px}a{color:var(--gold)}
@media(max-width:960px){
#filters{grid-template-columns:repeat(3,1fr)}
.match{grid-template-columns:1.15fr 2.2fr 1fr 1fr 1.2fr;font-size:14px}
.match small{display:block;margin:0}
}
@media(max-width:690px){
main{padding-top:15px}main>header{gap:7px;margin-bottom:12px}header img{width:35px}header small{font-size:12px}
nav{gap:8px}nav button{padding:10px;text-align:left}nav b{font-size:15px}
#filters{grid-template-columns:1fr 1fr;padding:10px 0;gap:8px}
#scoreboard{grid-template-columns:1fr;gap:8px}
.panel{padding:11px 14px}
.bar{margin:9px 0;height:5px}dl{padding-top:7px;margin-top:8px}dt{font-size:12px}dd{font-size:15px}
.meta{gap:4px 12px;padding:8px 12px}.meta code{margin-left:0}
.match{grid-template-columns:1fr auto auto auto;gap:4px 14px;padding:10px 12px}
.match .race{grid-row:2;grid-column:1/3;font-size:13px}
.match span:nth-last-child(-n+2){grid-row:1/3}.match b{grid-column:2}
.match span:nth-last-child(2){grid-column:3}
.match span:last-child{grid-column:4}
}
@media(max-width:440px){
header #language{padding:7px 9px;font-size:14px}
.line strong{font-size:22px} .line b{font-size:18px}
h2{font-size:18px}nav small{font-size:12px}#about{font-size:13px}
.match{grid-template-columns:1fr auto;gap:5px}
.match span:nth-last-child(-n+2){grid-column:auto;grid-row:3;text-align:left}
.match span:last-child{text-align:right}.match small{display:inline;margin-right:6px}
.match b{text-align:right}.match .race{grid-column:1/-1}
#supply{padding:4px 9px}th,td{padding:4px 1px}
}
`

function dashboard({duel,wide,clans}){
  const $=id=>document.getElementById(id)
  let zh=true,direct=true
  const t=(cn,en)=>zh?cn:en
  const models=['V12.1','V11']
  const outcomes=()=>[t('胜','Win'),t('平','Draw'),t('负','Loss')]
  const colors=['win','draw','loss']
  const views=[{},{}]
  const filters=()=>views[direct?0:1]
  const current=()=>direct?duel:wide
  const clan=i=>clans[i][zh?'zh':'en']
  const fog=f=>({all:t('全迷雾','Full fog'),partial:t('局部迷雾','Partial fog'),off:t('无雾','Clear')})[f]
  const mode=k=>k==='city'?t('经营','City'):t('战略','War')
  const objective=k=>k==='leaders'?t('击败领主','Defeat lords'):t('全歼','Eliminate')
  const seat=i=>i?t('后手','Second'):t('先手','First')
  const sides=n=>t(n+' 方',n+' armies')
  const fraction=n=>String(Number(n.toFixed(2)))
  const ratio=(a,b)=>b?fraction(a/b):'—'
  const budget=k=>k==='open'?t('不限次','Unlimited'):k.split('+').map(x=>x==='0'?'∞':x).join(' / ')
  const sum=(list,fn)=>list.reduce((total,row)=>total+Number(fn(row)),0)
  const terms=()=>[t('城镇操作','Town actions'),t('其中交易','Of which trades'),t('建设与升级','Builds & upgrades'),
    t('制作','Crafts'),t('训练','Training'),t('招募','Recruits')]
  function intro(){
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 指挥评测','Mistvale · AI evaluation')
    $('scope').textContent=t('V12.1 与 V11  ·  困难大地图','V12.1 and V11  ·  Hard, large maps')
    $('language').textContent=t('English','中文')
    $('reset').textContent=t('重置筛选','Reset filters')
    $('nav').setAttribute('aria-label',t('评测类型','Evaluation type'))
    for(const [i,btn] of Array.from($('nav').children).entries()){
      const n=i?wide.length:duel.length
      btn.setAttribute('aria-pressed',String(direct===!i))
      btn.innerHTML='<b>'+(i?t('原游戏同图对照','Original game'):t('双人换边对战','Head-to-head'))+'</b><small>'+
        t(n+' 图 · '+2*n+' 局',n+' maps · '+2*n+' games')+'</small>'
    }
    $('about').textContent=direct?
      t('两套 AI 直接交手，每张图交换一次先后手。达到回合上限未决出胜负计平局。','The two AIs face each other twice on each map, swapping seats. A timeout is a draw.'):
      t('两套 AI 分别从同一开局对抗原版电脑，每版每图只算首战。超时计负。','Each AI plays the original computer opponents from the same start. Only the first attempt counts. A timeout is a loss.')
    $('methods').innerHTML='<summary>'+t('规则与统计口径','Rules and scoring')+'</summary><p>'+
      (direct?t('双方各有自己的资源和视野，开局资金、基础材料及兵力数量相同。蓝方先手。第二局只交换 AI，地形、种族、部署和种子保持不变。任务为击败敌方领主。',
        'Each army has its own resources and vision. Both start with equal funds, materials and unit counts. Blue goes first. Only the controllers switch seats. Terrain, factions, deployment and seed stay fixed. The objective is to defeat the enemy lord.'):
        t('两版都控制玩家一方。大胜要求在回合上限的 40% 以内获胜，阵亡不超过一名，且领主保留至少 75% 生命。经营图还需满足地图建设和工程目标。',
          'Both versions play the player side. A decisive win takes at most 40% of the round limit, with at most one unit lost and at least 75% of lord HP left. City maps also require their building and project objectives.'))+
      '</p><p>'+t('胜率为胜场除以该版本的全部场次，含超时。阵亡仅计死亡单位。预算数字依次表示每回合城镇操作上限与交易上限，∞ 表示不限次。交易也占用城镇操作。',
        'Win rate is wins divided by all games for that version, including timeouts. Deaths count lost units. Limits are town actions and trades per turn, in that order. ∞ means no cap. Trades also count as town actions.')+
      '</p><p>'+t('两组评测分别统计。地图结果不能直接推断剧情战役的表现。','These tests are scored separately. They do not measure story campaigns.')+'</p>'
    $('supplyLabel').textContent=t('每回合经营操作','Economy per turn')
    $('supplyNote').textContent=t('按各自实际参与的回合数计算。一次买卖计一次交易，购买数量不影响计数。训练包括消耗资源升级英雄，招募独立计数。',
      'Each column uses that army’s own turns. A transaction counts once regardless of quantity. Training includes hero upgrades paid with resources. Recruitment is counted separately.')
    $('top').textContent=t('返回顶部 ↑','Back to top ↑')
    $('foot').textContent=t('雾河战记 · 离线战报','Mistvale · Offline results')
    $('empty').textContent=t('没有符合条件的地图，请调整筛选。','No maps match. Try a wider selection.')
    setupFilters()
    render()
  }
  function setupFilters(){
    const menu=(id,label,list)=>'<label>'+label+'<select id="'+id+'">'+[['',t('全部','All')],...list].map(([k,name])=>
      '<option value="'+k+'"'+(String(k)===filters()[id]?' selected':'')+'>'+name+'</option>').join('')+'</select></label>'
    const caps=[...new Set(current().map(m=>m.budget))].sort()
    const extra=direct?
      menu('seat',t('V12.1 行动顺序','V12.1 move order'),[0,1].map(x=>[x,seat(x)]))+
      menu('race',t('V12.1 种族','V12.1 faction'),clans.map((_,i)=>[i,clan(i)]))+
      menu('width',t('地图尺寸','Map size'),[[33,'33 × 25'],[41,'41 × 31']]):
      menu('sides',t('阵营数','Armies'),[2,3,4].map(n=>[n,sides(n)]))+
      menu('mode',t('玩法','Mode'),['war','city'].map(k=>[k,mode(k)]))+
      menu('goal',t('胜利目标','Objective'),['leaders','eliminate'].map(k=>[k,objective(k)]))
    const decisions=direct?[]:[['decisive',t('大胜','Decisive')],['gain',t('转胜','New win')],['drop',t('转负','New loss')]]
    $('filters').innerHTML=menu('fog',t('迷雾','Visibility'),['all','partial','off'].map(k=>[k,fog(k)]))+
      menu('budget',t('城镇 / 交易','Town / trade'),[['limited',t('有限额','Limited')],...caps.map(k=>[k,budget(k)])])+extra+
      menu('outcome',t('V12.1 赛果','V12.1 outcome'),[['won',t('胜','Win')],['timeout',t('超时','Timeout')],['lost',t('负','Loss')],...decisions])
  }
  function match(m,{teams,seat,races}){
    const f=filters(),[a,b]=teams
    if(f.fog&&m.fog!==f.fog||f.sides&&m.sides!==+f.sides||f.goal&&m.victory!==f.goal||f.mode&&m.mode!==f.mode)return false
    if(f.budget&&(f.budget==='limited'?m.budget==='open':m.budget!==f.budget))return false
    if(f.seat&&seat!==+f.seat||f.race&&races[0]!==+f.race||f.width&&m.w!==+f.width)return false
    return !f.outcome||({won:a.outcome===0,lost:a.outcome===2,timeout:a.timeout,
      decisive:a.decisive,gain:a.outcome===0&&b.outcome===2,drop:a.outcome===2&&b.outcome===0})[f.outcome]
  }
  function panel(games,i){
    const n=games.length,counts=colors.map((_,x)=>sum(games,g=>g.outcome===x))
    const score=outcomes().map((name,j)=>!direct&&j===1?'':'<b class="'+colors[j]+'">'+counts[j]+' '+name+'</b>').join('')
    const bar=counts.map((x,j)=>x?'<i class="'+colors[j]+'" style="flex:'+x+'"></i>':'').join('')
    const items=[[t('平均回合','Mean rounds'),ratio(sum(games,g=>g.rounds),n)],
      [t('场均阵亡','Deaths/game'),ratio(sum(games,g=>g.dead),n)],
      [direct?t('零阵亡胜局','Lossless wins'):t('大胜','Decisive wins'),sum(games,g=>direct?g.outcome===0&&!g.dead:g.decisive)]]
    return '<div class="panel"><div class="line"><b>'+models[i]+'</b><strong><small>'+t('胜率','Win rate')+' </small>'+
      (n?ratio(counts[0]*100,n)+'%':'—')+'</strong></div><div class="bar" aria-hidden="true">'+bar+
      '</div><div class="score">'+score+'<small>'+t('超时 ','Timeouts ')+sum(games,g=>g.timeout)+'</small></div><dl>'+
      items.map(([name,x])=>'<div><dt>'+name+'</dt><dd>'+x+'</dd></div>').join('')+'</dl></div>'
  }
  function result(g){
    const name=g.timeout?(direct?t('超时平局','Draw · time'):t('超时负','Loss · time')):
      g.decisive?t('大胜','Decisive'):outcomes()[g.outcome]
    return '<b class="'+colors[g.outcome]+'">'+name+'</b>'
  }
  function row(title,race,g,limit,deaths){
    return '<div class="match"><strong>'+title+'</strong><span class="race">'+race+'</span>'+result(g)+
      '<span><small>'+t('回合','Round')+'</small>'+g.rounds+' / '+limit+'</span>'+
      '<span><small>'+t('阵亡','Deaths')+'</small>'+deaths+'</span></div>'
  }
  function render(){
    const series=[[],[]]
    let count=0,html=''
    current().forEach((m,i)=>{
      let body=''
      for(const trial of m.trials){
        if(!match(m,trial))continue
        const {teams,races}=trial
        teams.forEach((g,j)=>series[j].push(g))
        if(direct)body+=row('V12.1 · '+seat(trial.seat),races.map(clan).join(' vs '),teams[0],m.limit,teams.map(g=>g.dead).join(' / '))
        else teams.forEach((g,j)=>{body+=row(models[j],clan(races[0]),g,m.limit,g.dead)})
      }
      if(!body)return
      count++
      const labels=[m.w+' × '+m.h,fog(m.fog),t('城镇 / 交易 ','Town / trade ')+budget(m.budget),t('丰度 ','Richness ')+m.richness]
      if(!direct)labels.unshift(sides(m.sides)+' · '+mode(m.mode)+' · '+objective(m.victory))
      html+='<article><header class="meta"><b>'+t('地图 ','Map ')+String(i+1).padStart(2,'0')+'</b>'+
        labels.map(label=>'<span>'+label+'</span>').join('')+'<code>'+t('种子 ','Seed ')+m.seed+'</code></header>'+body+'</article>'
    })
    const n=series[0].length
    $('count').textContent=t(count+' 图 · '+n+(direct?' 局':' 局 / 版本'),count+' maps · '+n+(direct?' games':' games per AI'))
    $('scoreboard').innerHTML=series.map(panel).join('')
    $('supplyTable').innerHTML='<thead><tr><th scope="col">'+t('每回合','Per turn')+'</th><th>V12.1</th><th>V11</th></tr></thead><tbody>'+
      terms().map((title,i)=>'<tr><th scope="row">'+title+'</th>'+
        series.map(games=>'<td>'+ratio(sum(games,g=>g.ops[i]),sum(games,g=>g.turns))+'</td>').join('')+'</tr>').join('')+'</tbody>'
    $('mapTitle').textContent=t('逐图记录','Map results')
    $('hint').textContent=direct?t('每行一局，先后手和赛果以 V12.1 为准。种族与阵亡按 V12.1 / V11 排列。','One game per row. Order and result refer to V12.1. Factions and deaths follow V12.1 / V11.'):
      t('每图列出两个版本的首战。转胜和转负表示 V12.1 相对 V11 的变化。','Both versions play each map once. New wins and losses show changes from V11 to V12.1.')
    $('maps').innerHTML=html
    $('empty').hidden=!!count
  }
  $('language').onclick=()=>{zh=!zh;intro()}
  $('nav').onclick=e=>{
    const button=e.target.closest('button')
    if(button){direct=button.id==='duel';intro()}
  }
  $('filters').onchange=e=>{filters()[e.target.id]=e.target.value;render()}
  $('reset').onclick=()=>{views[direct?0:1]={};setupFilters();render()}
  intro()
}

export function page(duel,wide){
  assert.deepEqual(duel.report.models,wide.report.models,'Panels used different models')
  const data=JSON.stringify({duel:extract(duel,'duel'),wide:extract(wide,'wide'),clans}).replaceAll('<','\\u003c')
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="duel-sha256" content="${duel.report.recordsSHA256}">
<meta name="wide-sha256" content="${wide.report.recordsSHA256}">
<title>雾河战记 · 指挥评测</title>
<style>${css}</style>
</head>
<body>
<main id="start">
<header>
  <img alt="" src="data:image/svg+xml;base64,${crest}">
  <div><h1 id="title"></h1><small id="scope"></small></div>
  <button id="language"></button>
</header>
<nav id="nav"><button id="duel"></button><button id="wide"></button></nav>
<p id="about"></p>
<details id="methods"></details>
<div id="filters"></div>
<div class="top"><h2 id="count" aria-live="polite"></h2><button id="reset"></button></div>
<div id="scoreboard"></div>
<details id="supply"><summary id="supplyLabel"></summary><table id="supplyTable"></table><p id="supplyNote"></p></details>
<div class="top"><h2 id="mapTitle"></h2><span class="note" id="hint"></span></div>
<section id="maps" aria-labelledby="mapTitle"></section>
<p id="empty" hidden></p>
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
  const dir=new URL('../training/mistvale/q-v12x/',import.meta.url)
  const inputs=['duel','wide'].map(name=>({
    report:JSON.parse(src(new URL(name+'-report.json',dir))),
    records:src(new URL(name+'.jsonl',dir))
  }))
  const html=page(...inputs).replaceAll('\r\n','\n')
  output(new URL('../release/Mistvale-V12.html',import.meta.url),html,mode)
  console.log(mode,'Mistvale-V12.html',inputs.map(x=>x.report.games),'games',sha(html))
}
