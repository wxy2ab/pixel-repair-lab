// Offline-only V13.5 match panels. New maps and historical fixtures stay
// separate, even when the opposing controller is the same.
import assert from 'node:assert/strict'
import {read,path,schedule} from './arena-mistvale-v135.mjs'
import {output,sha,src} from './mistvale-parallel.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import '../games/mistvale/units.js'

const clans=globalThis.MV.clans.map(c=>c.name)
const sides={all:0,duel:2,three:3,four:4}
const splits=['fresh','transfer','replay','head','war']
const outcome=t=>t.result.winner===t.seat?'win':t.result.reason==='timeout'?'timeout':t.result.winner===null?'draw':'loss'
const id=t=>t.config.seed+'/'+t.seat
const additional={
  clear:t=>t.config.fog==='off',partial:t=>t.config.fog==='partial',
  warLeaders:t=>t.config.mode==='war'&&t.config.victory==='leaders',
  cityEliminate:t=>t.config.mode==='city'&&t.config.victory==='eliminate'
}

// Rotate every seat on a given map before grouping. An opponent's win
// on another seat of the same match is not a matched comparison.
export function panel(games,prior){
  const data={}
  for(const [key,n] of Object.entries(sides)){
    const include=t=>!n||t.config.sides===n
    const now=games.filter(include),before=prior.filter(include)
    const direct=evaluate(now),base=evaluate(before),changes=paired(now,before)
    const groups=data[key]={}
    for(const [k,v] of Object.entries(direct)){
      const select=k.startsWith('seat')?t=>k==='seat'+(t.seat+1):additional[k]
      if(!changes[k]&&!select)continue
      const p=changes[k]??paired(now.filter(select),before.filter(select)).all
      assert.equal(p.games,v.games)
      assert.equal(p.wins,v.wins)
      assert.equal(p.previousWins,base[k].wins)
      groups[k]={
        games:v.games,maps:v.maps,wins:v.wins,losses:v.losses,draws:v.draws,timeouts:v.timeouts,
        rate:v.rate,ci:v.rateCI,matched:v.matchedRate,gap:v.gapPP,gapCI:v.gapCI,
        previous:p.previousRate,prevWins:p.previousWins,prevTimeouts:base[k].timeouts,
        gained:p.gained,lost:p.lost,change:p.gapPP,changeCI:p.gapCI
      }
    }
  }
  return data
}

// A group records the outcome of the entire game, including time lost
// after the player's seat has already been eliminated.
export function timeoutHistory(now,before,older){
  function snapshot({result:r,seat,stats}){
    return {outcome:outcome({seat,result:r}),rounds:r.rounds,exited:r.outAt[seat],
      hp:r.hp[seat],rest:r.hp.reduce((a,b)=>a+b,0)-r.hp[seat],
      hires:stats.hires,losses:r.losses[seat],attacks:stats.attacks,
      lords:r.lordHP,alive:r.survivors}
  }
  const lookup=games=>new Map(games.map(g=>[id(g),g]))
  const old=lookup(older),base=lookup(before)
  assert.equal(old.size,324)
  assert.equal(base.size,324)
  assert.equal(now.length,324)
  assert.equal(lookup(now).size,324)
  const cases=now.map(t=>{
    const a=old.get(id(t)),b=base.get(id(t))
    for(const ref of [a,b]){
      assert.deepEqual(ref.config,t.config)
      assert.equal(ref.openingHash,t.openingHash)
      assert.equal(ref.terrainHash,t.terrainHash)
    }
    const group=outcome(b)==='timeout'?(outcome(a)==='timeout'?'persistent':'added'):'other'
    const {config:c,seat}=t
    return {seed:c.seed,seat:seat+1,sides:c.sides,race:c.races[seat],group,mode:c.mode,
      victory:c.victory,fog:c.fog,limit:c.townLimits?.actions,
      before:snapshot(b),now:snapshot(t)}
  })
  for(const [group,count] of Object.entries({persistent:98,added:28,other:198}))
    assert.equal(cases.filter(t=>t.group===group).length,count)
  return cases
}

function collect(){
  const files={},panels={},seeds=new Set(),terrain=new Set(),versions=new Set()
  const checked=name=>{
    const records=read(name),meta=JSON.parse(src(path(name+'.json')))
    files[name]=sha(src(path(name+'.jsonl')))
    assert.equal(files[name],meta.sha)
    assert.equal(records.length,meta.games)
    assert.equal(records.filter(t=>outcome(t)==='win').length,meta.wins)
    assert.equal(records.filter(t=>outcome(t)==='timeout').length,meta.timeouts)
    if(name.endsWith('/final')&&!name.startsWith('../')){
      assert.match(meta.digest,/^[0-9a-f]{64}$/)
      versions.add(meta.digest)
    }
    return records
  }
  let history
  for(const split of splits){
    const games=checked(split+'/final')
    const reference=['fresh','transfer'].includes(split)?split+'/v134':'../q-v134/ember/'+split
    const prior=checked(reference)
    const jobs=schedule(split)
    assert.equal(games.length,jobs.length)
    for(const [index,t] of games.entries()){
      const {config,seat,i}=t
      assert.deepEqual({config,seat,i},jobs[index])
      assert.match(t.actionsSHA256,/^[0-9a-f]{64}$/)
      if(seat){
        assert.equal(t.openingHash,games[index-1].openingHash)
        assert.equal(t.terrainHash,games[index-1].terrainHash)
      }else{
        assert.ok(!seeds.has(config.seed)&&!terrain.has(t.terrainHash),'Map repeated between panels')
        seeds.add(config.seed)
        terrain.add(t.terrainHash)
      }
    }
    panels[split]=panel(games,prior)
    if(split==='replay')history=timeoutHistory(games,prior,checked('../q-v133/head/final'))
  }
  assert.equal(versions.size,1,'Mismatched controller versions')
  return {panels,history,files}
}

const css=`
:root{color-scheme:dark;--ink:#eff5f1;--muted:#b2c7cd;--line:#355361;--gold:#ffda96;--blue:#9cd9f4;--good:#85e2bd;--bad:#ffad99;--amber:#e9b765}
*{min-width:0;box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse 960px 480px at 34% 0,#244755,transparent),#091722;color:var(--ink);font:15px/1.52 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
main{width:min(1056px,93%);margin:0 auto;padding:24px 0 32px}
h1,h2,p,dl,dd,figure{margin:0}
h1,h2{color:#ffebc5;font:600 clamp(21px,3vw,32px)/1.3 Georgia,"Songti SC",serif}
h2{font-size:21px}
header,footer,.title,.line,.caseHead{display:flex;align-items:center;justify-content:space-between;gap:12px}
header div{flex:1}
header img{width:54px}
small,.note,dt,footer{color:var(--muted);font-weight:400;font-size:13px}
small{display:block}
a,summary,.gold{color:var(--gold)}
.blue{color:var(--blue)}
.good{color:var(--good)}
.bad{color:var(--bad)}
button,select{font:inherit;background:#122937;border:1px solid #426273;border-radius:8px;color:var(--ink);min-height:44px;padding:7px 12px;cursor:pointer}
button:hover,select:hover{border-color:var(--good)}
button:disabled{opacity:.45;cursor:default}
button[aria-pressed=true]{color:var(--gold);background:#30424a;border-color:var(--gold);box-shadow:inset 0 -2px var(--gold)}
:focus-visible{outline:2px solid var(--good);outline-offset:3px}
section{margin-top:26px}
.title{flex-wrap:wrap;margin:0 0 10px;gap:4px 10px}
p{margin-top:9px}
nav,.numbers,.pair,.inputs{display:grid;gap:10px}
#samples{display:grid;grid-template-columns:2fr 3fr;gap:18px;margin-top:18px}
#samples span{display:block;font-size:13px;margin-bottom:5px;color:var(--muted)}
#samples nav,.inputs{grid-auto-flow:column;grid-auto-columns:1fr}
#samples button{padding:6px}
#sides,#tabs{grid-template-columns:repeat(4,1fr);margin-top:14px}
#sides button{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px}
#sides b{font-size:19px}
.card,.table{border:1px solid var(--line);border-radius:14px;background:#132733}
.card{padding:16px 18px}
#mainCard{background:linear-gradient(135deg,#203f4f,#132632);margin-top:10px}
.numbers{grid-template-columns:repeat(3,1fr);gap:0}
.numbers>div+div{border-left:1px solid var(--line);padding-left:17px}
.numbers>div{padding-right:10px}
.numbers>div:last-child{padding-right:0}
dt{font-size:15px}
dd strong{display:block;font-size:clamp(28px,3.7vw,38px);font-weight:600}
#score{border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:4px 20px;margin-top:12px;padding-top:12px}
.pair,#comparison{grid-template-columns:1fr 1fr}
#focus b{font-size:17px}
.pair .line{gap:4px;flex-wrap:wrap}
.pair .line strong{color:var(--gold);font-size:24px}
.pair small{margin-top:5px}
#tabs{margin:8px 0 10px}
.table{padding:0 16px}
.row{display:grid;grid-template-columns:1.25fr .85fr .85fr 2fr;gap:8px 20px;align-items:center;padding:13px 0}
.row+.row{border-top:1px solid var(--line)}
.row .metric,.row .delta{text-align:right}
.metric b{font-size:18px}
.delta{display:grid;grid-template-columns:1fr 1.05fr;align-items:center;gap:12px}
.axis{height:2px;background:#496878;position:relative;margin:0 6px}
.axis:before,.axis i,.axis em{position:absolute;display:block}
.axis:before{content:"";width:1px;height:24px;left:50%;top:-11px;background:#abc1c9}
.axis i{height:4px;top:-1px;background:currentColor;border-radius:3px}
.axis em{width:11px;height:11px;background:currentColor;border:1px solid #102332;transform:translate(-50%,-50%) rotate(45deg);top:1px}
.head{color:var(--muted);font-size:13px}
.mobile{display:none}
#history{border-top:1px solid var(--line);padding-top:24px}
#flow{margin-top:14px}
.split{display:grid;grid-template-columns:1.2fr 2fr;gap:12px;align-items:center}
.split+.split{border-top:1px solid var(--line);padding-top:14px;margin-top:14px}
.split strong{font-size:18px}
.track{border-radius:6px;height:13px;display:flex;overflow:hidden;background:#0a1820}
.track span{height:100%}
.legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:6px;font-size:14px}
.legend span:before{content:'';display:inline-block;width:9px;height:9px;background:var(--key);border-radius:2px;margin-right:5px}
details{margin:16px 0 0}
summary{cursor:pointer;font-size:16px;padding:7px 0}
.inputs{margin:12px 0}
select{display:block;width:100%}
label{color:var(--muted);font-size:13px}
label select{margin-top:3px;font-size:15px}
.caseHead{margin:14px 0;flex-wrap:wrap}
.caseHead span{flex:1;text-align:center}
#example .line{margin-bottom:12px;flex-wrap:wrap;gap:4px}
#example p{font-size:14px}
#example small{margin-top:6px}
footer{border-top:1px solid var(--line);margin-top:20px;padding-top:15px}
@media(max-width:810px){
 #samples{gap:12px}
 .row{grid-template-columns:1.2fr .8fr .8fr 1.25fr;gap:8px}
 .delta{grid-template-columns:1fr;gap:8px}
 .axis{margin:7px}
 .numbers>div+div{padding-left:10px}
 .card{padding:13px}
 .table{padding:0 12px}
 #sides button,#tabs button,#comparison button{font-size:14px;padding:7px}
 nav,.pair{gap:6px}
}
@media(max-width:620px){
 main{padding:14px 0 25px}
 body{font-size:14px}
 section{margin-top:20px}
 header img{width:34px}
 header{gap:7px}
 header button{padding:5px 8px}
 h1,h2{font-size:18px}
 #samples,.pair,.split{grid-template-columns:1fr}
 #samples{margin-top:12px;gap:8px}
 #samples button,#sides button,#tabs button{padding:6px 2px;font-size:13px}
 #sides button{display:block}
 #sides b{display:block;font-size:16px}
 #comparison button{padding:6px 4px}
 .numbers{grid-template-columns:1fr 1fr;gap:10px}
 .numbers>div+div{padding-left:8px}
 .numbers>div:last-child{grid-column:1/-1;display:flex;align-items:center;gap:9px;justify-content:space-between;padding:8px 0 0;border-left:none;border-top:1px solid var(--line)}
 .numbers>div:last-child dd{text-align:right}
 .numbers>div:last-child strong{font-size:22px}
 dt{font-size:13px}
 .note,small{font-size:12px}
 #score{gap:5px 13px;font-size:13px}
 #tabs{grid-template-columns:1fr 1fr}
 .row{grid-template-columns:1fr 1fr;gap:4px}
 .row>div:first-child{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px}
 .head{display:none}
 .mobile{display:inline;font-size:13px}
 .metric.gold{text-align:left}
 .delta{grid-column:1/-1;grid-template-columns:1fr 1.3fr}
 .inputs{grid-auto-flow:row}
 .split{gap:6px}
 .caseHead{gap:6px}
 .caseHead button{padding:6px 10px}
}
`

function app(panels,history,names){
  const $=key=>document.getElementById(key)
  let zh=true,pool='fresh',size='all',tab='races',comparison='direct',page=0
  const t=(cn,en)=>zh?cn:en
  const text=(id,cn,en)=>{$(id).textContent=t(cn,en)}
  const pct=n=>n.toFixed(1)+'%'
  const sign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1)
  const points=n=>sign(n)+t(' 个百分点',' pp')
  const interval=(range,format=sign)=>range?'['+range.map(format).join(', ')+']':t('样本少或无变异','Sparse or constant')
  const tone=range=>!range?'':range[0]>0?'good':range[1]<0?'bad':''
  const version=key=>['transfer','war'].includes(key)?'V12.4':'V13.1'
  const faction=k=>names[k][zh?'zh':'en']
  const count=v=>t(v.maps+' 张图 · '+v.games+' 局',v.maps+' maps · '+v.games+' games')
  const wins=v=>v.wins+'/'+v.games+t(' 胜',' wins')
  const sideLabels=()=>({all:t('全部','All'),duel:t('双人','Duels'),three:t('三方','3-way'),four:t('四方','4-way')})
  function tabs(){
    return {
      races:[t('六个种族','Factions'),Object.fromEntries(names.map((_,i)=>['race'+i,faction(i)]))],
      seats:[t('出手座次','Turn order'),Object.fromEntries([1,2,3,4].map(i=>['seat'+i,t('第 '+i+' 席','Seat '+i)]))],
      limits:[t('迷雾与经营','Fog & limits'),{fog:t('全迷雾','Full fog'),partial:t('局部迷雾','Partial fog'),
        clear:t('无迷雾','Clear'),fogOne:t('全雾 · 操作与交易各 1 次','Full fog · 1 action, 1 trade'),
        one:t('操作 1 次 · 交易 1 次','1 action · 1 trade'),two:t('操作 2 次 · 交易 1 次','2 actions · 1 trade'),
        open:t('不限次数','No limits'),categoryCaps:t('分项限次','Category caps'),sixBuildings:t('六建筑目标','Six buildings')}],
      goals:[t('玩法与目标','Modes & goals'),{war:t('战略','War'),city:t('经营','City'),leaders:t('击败领主','Defeat lords'),
        eliminate:t('全歼','Eliminate'),warLeaders:t('战略 · 击败领主','War · lords'),cityEliminate:t('经营 · 全歼','City · eliminate')}]
    }
  }
  function buttons(id,items,active){
    const nav=$(id)
    if(!nav.children.length)nav.innerHTML=Object.keys(items).map(k=>'<button value="'+k+'"></button>').join('')
    for(const b of nav.children){
      b.setAttribute('aria-pressed',String(b.value===active))
      b.innerHTML=items[b.value]
    }
  }
  function overview(data,rival){
    const v=data[size].all
    const label=sideLabels()[size]
    const fresh=pool==='fresh'||pool==='transfer'
    const heading=fresh?t('独立新图','New maps'):pool==='replay'?t('历史超时回归','Timeout replay'):t('历史复测','Historical replay')
    $('headline').textContent=heading+' · V13.5 × '+rival+' · '+label
    $('sample').textContent=count(v)
    text('intro','每局 V13.5 指挥一方，'+rival+' 指挥其余各方，各自为战。轮换每个座位，保持种族和出手顺序固定。V13.4 在相同开局另打一遍。下方按钮显示 V13.5 胜率。',
      'V13.5 commands one seat against independent '+rival+' opponents. Each map rotates every seat with factions and turn order fixed. V13.4 plays the same openings separately. Buttons show V13.5 win rates.')
    const card=(label,css,value,note)=>'<div><dt>'+label+'</dt><dd><strong class="'+css+'">'+value+'</strong><small>'+note+'</small></dd></div>'
    $('totals').innerHTML=card('V13.5 · '+wins(v),'gold',pct(v.rate),'95% '+interval(v.ci,pct))+
      card(rival+t(' 同席',' matched'),'blue',pct(v.matched),t('按出手座位加权','Weighted by seat'))+
      card(t('V13.5 同席差值','V13.5 matched gap'),tone(v.gapCI),points(v.gap),'95% '+interval(v.gapCI))
    $('score').innerHTML=[
      t('V13.5 胜 ','V13.5 wins ')+v.wins,t('任一对手胜 ','Any rival wins ')+v.losses,
      t('超时 ','Timeouts ')+v.timeouts,...(v.draws>v.timeouts?[t('其他平局 ','Other draws ')+(v.draws-v.timeouts)]:[])
    ].map(s=>'<span>'+s+'</span>').join('')
    $('previous').innerHTML='V13.4 · '+v.prevWins+'/'+v.games+t(' 胜',' wins')+' ('+pct(v.previous)+') · '+
      t('超时 ','Timeouts ')+v.prevTimeouts+' → '+v.timeouts+' · '+t('换用 V13.5 后新赢 ','Switching to V13.5 gained ')+v.gained+
      t(' 局，丢掉 ',' wins and lost ')+v.lost+t(' 局。差值 ','. Change ')+
      '<b class="'+tone(v.changeCI)+'">'+points(v.change)+'</b> · 95% '+interval(v.changeCI)
    buttons('sides',Object.fromEntries(Object.entries(sideLabels()).map(([k,title])=>[k,title+'<b>'+pct(data[k].all.rate)+'</b>'])),size)
  }
  // The two focus groups are fixed for each map panel, regardless of
  // the army-count filter. Every other table honors that filter.
  function focus(data,rival){
    text('focusTitle','重点对局','Focus groups')
    text('focusScope','当前地图组 · 固定参赛方数','Selected map set · fixed army counts')
    const card=(name,v)=>'<div class="card"><div class="line"><b>'+name+'</b><strong>'+pct(v.rate)+'</strong></div>'+
      '<p>'+t('V13.4 → V13.5 胜场 ','Wins · V13.4 → V13.5 ')+v.prevWins+' → '+v.wins+' / '+v.games+
      ' · '+t('超时 ','Timeouts ')+v.prevTimeouts+' → '+v.timeouts+'</p><small>'+rival+t(' 同席 ',' matched ')+pct(v.matched)+
      ' · '+t('相对 V13.4 ','vs V13.4 ')+'<b class="'+tone(v.changeCI)+'">'+points(v.change)+'</b> · 95% '+interval(v.changeCI)+'</small></div>'
    $('focus').innerHTML=card(faction(4)+' · '+sideLabels().four,data.four.race4)+
      card(faction(1)+' · '+sideLabels().duel,data.duel.race1)
  }
  function chart(data,rival){
    const groups=tabs(),direct=comparison==='direct'
    const ref=direct?rival+t(' 同席',' matched'):'V13.4'
    buttons('tabs',Object.fromEntries(Object.entries(groups).map(([k,[label]])=>[k,label])),tab)
    buttons('comparison',{direct:t('对战 ','Against ')+rival,prior:t('对比上一版 V13.4','Compare with V13.4')},comparison)
    text('chartTitle',sideLabels()[size]+' · 分组胜率',sideLabels()[size]+' · Win rates')
    text('caption','菱形表示 V13.5 与所选参照的胜率差值。横线为 95% 区间，竖线为零，刻度为 −100 到 +100 个百分点。组间存在重叠，区间包含零时不足以判断哪方更强。',
      'Diamonds show V13.5 minus the selected reference. Lines show 95% intervals on a scale of −100 to +100 percentage points, centered at zero. Groups overlap. Intervals containing zero do not establish superiority.')
    const metric=(label,value,css,note)=>'<div class="metric '+css+'"><span class="mobile">'+label+' </span><b>'+pct(value)+'</b><small>'+note+'</small></div>'
    const row=(label,v)=>{
      const delta=direct?v.gap:v.change,ci=direct?v.gapCI:v.changeCI
      const bar=ci?'<i style="left:'+(50+ci[0]/2)+'%;width:'+((ci[1]-ci[0])/2)+'%"></i>':''
      return '<div class="row"><div><b>'+label+'</b><small>'+count(v)+'</small></div>'+
        metric('V13.5',v.rate,'gold',wins(v))+
        metric(ref,direct?v.matched:v.previous,'blue',direct?t('同席加权','Matched seats'):v.prevWins+'/'+v.games+t(' 胜',' wins'))+
        '<div class="delta '+tone(ci)+'"><div class="axis" aria-hidden="true">'+bar+'<em style="left:'+(50+delta/2)+'%"></em></div>'+
        '<div><b>'+points(delta)+'</b><small>'+interval(ci)+'</small></div></div></div>'
    }
    $('chart').innerHTML='<div class="row head"><span>'+groups[tab][0]+'</span><span class="metric gold">V13.5</span>'+
      '<span class="metric blue">'+ref+'</span><span class="delta"><span>'+t('← 0 →','← 0 →')+'</span><span>'+t('差值 · 95% 区间','Gap · 95% CI')+'</span></span></div>'+
      Object.entries(groups[tab][1]).filter(([k])=>data[size][k]).map(([k,label])=>row(label,data[size][k])).join('')
  }
  function paint(){
    const data=panels[pool],rival=version(pool)
    buttons('new',{fresh:'V13.1',transfer:'V12.4'},pool)
    buttons('past',{replay:t('超时回归','Timeouts'),head:'V13.1',war:'V12.4'},pool)
    overview(data,rival)
    focus(data,rival)
    chart(data,rival)
  }

  const outcomes=()=>({win:t('胜','Won'),loss:t('负','Lost'),timeout:t('超时','Timeout'),draw:t('其他平局','Draw')})
  const total=(items,kind)=>items.filter(x=>x.now.outcome===kind).length
  const cohort=(items,group)=>items.filter(x=>group==='all'||x.group===group)
  function flow(){
    const colors={win:'var(--good)',loss:'var(--bad)',timeout:'var(--amber)',draw:'var(--muted)'}
    const split=(name,items)=>{
      const groups=Object.entries(outcomes()).filter(([k])=>k!=='draw'||total(items,k))
      const mark=groups.map(([k])=>'<span style="background:'+colors[k]+';width:'+(total(items,k)*100/items.length)+'%"></span>').join('')
      const legend=groups.map(([k,label])=>'<span style="--key:'+colors[k]+'">'+label+' '+total(items,k)+'</span>').join('')
      return '<div class="split"><strong>'+name+' · '+items.length+'</strong><div><div class="track" aria-hidden="true">'+mark+
        '</div><div class="legend">'+legend+'</div></div></div>'
    }
    const old=history.filter(x=>x.group!=='other'),other=cohort(history,'other')
    const added=total(other,'timeout'),kept=total(old,'timeout'),all=added+kept
    const fromWins=total(other.filter(x=>x.before.outcome==='win'),'timeout')
    const fromLosses=total(other.filter(x=>x.before.outcome==='loss'),'timeout')
    text('historyTitle','历史超时复盘','Historical timeouts')
    text('historyScope','固定旧图 · 对战 V13.1 · 324 局','Original maps · vs V13.1 · 324 games')
    text('historyIntro','以下始终显示原来 324 局的换位复测。V13.4 有 126 场超时，其中 98 场在 V13.3 时也超时，28 场在 V13.4 时首次出现。色条按 V13.5 的结果划分，各行独立计数。',
      'This section always covers the same 324 historical games. V13.4 timed out in 126, including 98 that also timed out under V13.3 and 28 new ones. Each bar shows V13.5 outcomes in one distinct group.')
    $('flow').innerHTML=split(t('连续两版超时','Both timed out'),cohort(old,'persistent'))+
      split(t('V13.4 新增超时','New in V13.4'),cohort(old,'added'))+
      split(t('V13.4 未超时','No timeout in V13.4'),other)
    text('transition','原来 126 场超时中，V13.5 赢了 '+total(old,'win')+' 场，输了 '+total(old,'loss')+' 场，仍有 '+kept+' 场超时。另有 '+added+' 场新超时，其中 '+fromWins+' 场原先获胜，'+fromLosses+' 场原先失败。超时总数从 126 变为 '+all+'。',
      'Of 126 previous timeouts, V13.5 won '+total(old,'win')+', lost '+total(old,'loss')+' and timed out again in '+kept+'. It added '+added+' new timeouts, including '+fromWins+' previous wins and '+fromLosses+' previous losses. The total changed from 126 to '+all+'.')
    text('examples','逐局查看开局与终局','Inspect individual results')
    text('batchLabel','历史分组','Historical group')
    text('resultLabel','V13.5 结果','V13.5 outcome')
    const options=(key,choices)=>{
      const select=$(key),old=select.value
      select.innerHTML=Object.entries(choices).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')
      if(old)select.value=old
    }
    options('batch',{persistent:t('连续超时 · 98','Persistent · 98'),added:t('V13.4 新增 · 28','Added in V13.4 · 28'),
      other:t('V13.4 未超时 · 198','No timeout in V13.4 · 198'),all:t('全部 · 324','All · 324')})
    const choices=outcomes()
    if(!total(history,'draw'))delete choices.draw
    options('result',{all:t('全部','All'),...choices})
    text('back','上一局','Previous')
    text('next','下一局','Next')
    text('caseNote','总生命按终局全部存活单位计算。领主生命与存活单位数按出手座次排列。数据仅供赛后复盘，己方可能在其他各方超时前已经出局。',
      'Final HP includes all surviving units. Lord HP and survivor counts follow seat order. These are post-game results. A seat may be out when other armies time out.')
    inspect()
  }
  function inspect(){
    const result=$('result').value
    const cases=cohort(history,$('batch').value).filter(x=>result==='all'||x.now.outcome===result)
    $('back').disabled=page===0
    $('next').disabled=page+1>=cases.length
    $('which').textContent=cases.length?(page+1)+' / '+cases.length:'0 / 0'
    const x=cases[page]
    if(!x){
      text('example','该分组没有符合条件的对局。','No matching games in this group.')
      return
    }
    const labels=tabs()
    const limits=labels.limits[1],goals=labels.goals[1]
    const scenario=[goals[x.mode],goals[x.victory],limits[{off:'clear',partial:'partial',all:'fog'}[x.fog]],
      limits[({1:'one',2:'two',3:'categoryCaps'})[x.limit]||'open']].join(' · ')
    const card=(label,v)=>'<div class="card"><div class="line"><b>'+label+'</b><strong>'+outcomes()[v.outcome]+'</strong></div>'+
      '<p>'+t('终局回合 ','Final round ')+v.rounds+(v.exited==null?'':' · '+t('出局回合 ','Eliminated in ')+v.exited)+'</p>'+
      '<small>'+t('己方 / 其他各方总生命 ','Final HP · own / rivals ')+v.hp+' / '+v.rest+'</small>'+
      '<small>'+t('各方领主生命 ','Lord HP by seat ')+v.lords.join(' / ')+'</small>'+
      '<small>'+t('各方存活单位 ','Survivors by seat ')+v.alive.join(' / ')+'</small>'+
      '<small>'+t('己方招募 ','Recruited ')+v.hires+' · '+t('阵亡 ','Lost ')+v.losses+' · '+t('普攻 ','Attacks ')+v.attacks+'</small></div>'
    $('example').innerHTML='<div class="line"><b>'+faction(x.race)+' · '+t(x.sides+' 方 · 第 '+x.seat+' 席',x.sides+'-way · seat '+x.seat)+
      '</b><small>'+t('地图种子 ','Seed ')+x.seed+'</small></div><small>'+scenario+'</small><div class="pair">'+card('V13.4',x.before)+card('V13.5',x.now)+'</div>'
  }
  function language(){
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 围城战报','Mistvale · Siegecraft')
    text('label','V13.5 · 离线对战统计','V13.5 · Offline arena results')
    text('language','English','中文')
    text('independent','独立新图 · 选择对手','New maps · opponent')
    text('historic','历史回归 · 选择对局','Historical maps · replay set')
    for(const [id,label] of Object.entries({new:$('independent').textContent,past:$('historic').textContent,
      sides:t('参赛方数','Army count'),tabs:t('比较分组','Compare by'),comparison:t('参照对象','Reference')}))$(id).setAttribute('aria-label',label)
    text('method','统计方法与适用范围','Metrics and scope')
    text('matching','同席胜率取对手指挥相同种族、同一座位时的胜率。先在各个座位平均，再按 V13.5 的场次加权。多人混战中，其他各方合计胜场可能更多。与 V13.4 比较时，固定地图、对手和座位，统计两版胜负的变化。',
      'The matched rate averages opponent wins in the same faction and seat across rotations, then weights seats by V13.5 games. Rivals combined can win more games in a free-for-all. The V13.4 comparison keeps opponents, maps and seats fixed.')
    text('uncertainty','95% 区间按参赛方数分层，以地图为单位重采样 4,000 次。同图的不同座位一起抽取。少于六张图或区间两端相同时不显示区间。小分组未做多重比较校正。',
      '95% intervals use 4,000 bootstrap samples stratified by army count, keeping all rotations of a map together. Intervals are omitted for fewer than six maps or identical bounds. Subgroup estimates have no multiple-comparison correction.')
    text('rules','独立新图和历史回归分别统计。此页不含训练对局。所有胜率均保留超时和其他平局。仅覆盖单层大地图战略与经营模式，经营胜利需满足建筑和指定工程条件。',
      'New and historical maps are separate. Training games are excluded. Rates include timeouts and draws. These are large, single-layer war and city maps. City victories require buildings and any specified project.')
    text('foot','雾河战记 · V13.5','Mistvale · V13.5')
    text('top','回到顶部 ↑','Back to top ↑')
    paint()
    flow()
  }
  for(const id of ['new','past','sides','tabs','comparison'])$(id).onclick=event=>{
    const button=event.target.closest('button')
    if(!button)return
    if(id==='sides')size=button.value
    else if(id==='tabs')tab=button.value
    else if(id==='comparison')comparison=button.value
    else pool=button.value
    paint()
  }
  for(const id of ['batch','result'])$(id).onchange=()=>{page=0;inspect()}
  $('back').onclick=()=>{page--;inspect()}
  $('next').onclick=()=>{page++;inspect()}
  $('language').onclick=()=>{zh=!zh;language()}
  language()
}

export function page({panels,history,files}){
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  const payload=JSON.stringify([panels,history,clans]).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="data-sha256" content="${sha(JSON.stringify(files))}">
<title>雾河战记 · 围城战报</title>
<style>${css}</style></head>
<body><main id="start">
<header><img alt="" src="data:image/svg+xml;base64,${crest}"><div><h1 id="title"></h1><small id="label"></small></div>
  <button id="language"></button></header>
<div id="samples">
 <div><span id="independent"></span><nav id="new"></nav></div>
 <div><span id="historic"></span><nav id="past"></nav></div>
</div>
<section aria-labelledby="headline">
 <div class="title"><h2 id="headline" aria-live="polite"></h2><small id="sample"></small></div>
 <p id="intro" class="note"></p>
 <nav id="sides"></nav>
 <div class="card" id="mainCard"><dl class="numbers" id="totals"></dl><div id="score"></div></div>
 <p id="previous"></p>
</section>
<section aria-labelledby="focusTitle">
 <div class="title"><h2 id="focusTitle"></h2><small id="focusScope"></small></div>
 <div class="pair" id="focus"></div>
</section>
<section aria-labelledby="chartTitle">
 <div class="title"><h2 id="chartTitle"></h2></div>
 <nav id="comparison"></nav><nav id="tabs"></nav>
 <figure><div id="chart" class="table"></div><figcaption><p class="note" id="caption"></p></figcaption></figure>
 <details><summary id="method"></summary>
 <p class="note" id="matching"></p><p class="note" id="uncertainty"></p><p class="note" id="rules"></p></details>
</section>
<section id="history" aria-labelledby="historyTitle">
 <div class="title"><h2 id="historyTitle"></h2><small id="historyScope"></small></div>
 <p id="historyIntro" class="note"></p>
 <div class="card" id="flow"></div><p id="transition"></p>
 <details id="cases"><summary id="examples"></summary>
 <div class="inputs"><label><span id="batchLabel"></span><select id="batch"></select></label>
 <label><span id="resultLabel"></span><select id="result"></select></label></div>
 <div class="caseHead"><button id="back"></button><span id="which"></span><button id="next"></button></div>
 <div id="example" aria-live="polite"></div><p class="note" id="caseNote"></p>
 </details>
</section>
<footer><span id="foot"></span><a href="#start" id="top"></a></footer>
</main><script>(${app.toString()})(...${payload})</script></body></html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const [mode,...extra]=process.argv.slice(2)
  assert.ok(['--write','--verify'].includes(mode)&&!extra.length,'Use --write or --verify')
  const html=page(collect())
  output(new URL('../release/Mistvale-V13.5.html',import.meta.url),html)
  console.log('Mistvale-V13.5.html',sha(html))
}
