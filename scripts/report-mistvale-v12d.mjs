// node scripts/report-mistvale-v12d.mjs --write | --verify
// The report ships only map descriptors and outcomes, never policy inputs.
import assert from 'node:assert/strict'
import {dir,schedule,faction} from './mistvale-v12d-maps.mjs'
import {src,output,sha} from './mistvale-parallel.mjs'
import '../games/mistvale/units.js'

const clans=globalThis.MV.clans.map(c=>c.name)
const idx=g=>g.config.seed+'/'+g.seat
export function extract(test,baseline){
  const fixtures=schedule('test')
  function panel(text){
    const expected=new Map(fixtures.map(g=>[idx(g),g]))
    const records=new Map()
    for(const line of text.trimEnd().split('\n')){
      const g=JSON.parse(line),key=idx(g),job=expected.get(key)
      assert.ok(job,'Unknown or duplicate seat '+key)
      expected.delete(key)
      const {label,i,group,config,seat,openingHash,terrainHash,result}=g
      assert.deepEqual({label,i,group,config,seat},job,'Unexpected opening '+key)
      for(const h of [openingHash,terrainHash])assert.match(h,/^[0-9a-f]{64}$/)
      const {winner,rounds,reason,losses}=result,n=config.sides??2
      assert.ok(winner===null||Number.isSafeInteger(winner)&&winner>=0&&winner<n)
      assert.equal(winner===null,['draw','timeout'].includes(reason))
      assert.ok(Number.isSafeInteger(rounds)&&rounds>0)
      assert.ok(losses.length===n&&losses.every(v=>Number.isSafeInteger(v)&&v>=0))
      records.set(key,{openingHash,terrainHash,winner,rounds,timeout:reason==='timeout',losses:losses[seat]})
    }
    assert.equal(expected.size,0,'Missing seats')
    return records
  }
  const current=panel(test),previous=panel(baseline),bySeed=new Map()
  return fixtures.map(job=>{
    const {config:c,group,seat}=job,key=idx(job)
    const {openingHash,terrainHash,winner,rounds,timeout,losses}=current.get(key)
    const prior=previous.get(key)
    assert.equal(prior.openingHash,openingHash,'Different starting positions')
    assert.equal(prior.terrainHash,terrainHash,'Different terrain')
    if(bySeed.has(c.seed))assert.deepEqual(bySeed.get(c.seed),[openingHash,terrainHash])
    else bySeed.set(c.seed,[openingHash,terrainHash])
    const {seed,size,sides=2,mode='war',victory='leaders',fog,richness,townLimits:cap}=c
    return {seed,size,sides,mode,victory,fog,richness,budget:cap?cap.actions+'+'+cap.trade:'open',
      race:faction(c,seat),seat,group,winner,rounds,timeout,losses,prior:prior.winner}
  })
}

// When the selection contains e.g. a single Tidekin seat, the other
// rotations of that map put V11 on precisely that seat. Opposing seats
// are not independent maps. Never count them as additional challenger trials.
export function compare(games,selection=games){
  const rotations=new Map()
  for(const g of games){
    if(!rotations.has(g.seed))rotations.set(g.seed,[])
    rotations.get(g.seed).push(g)
  }
  let wins=0,draws=0,timeouts=0,prior=0,gained=0,lost=0,v11=0,entries=0
  for(const g of selection){
    const now=g.winner===g.seat,then=g.prior===g.seat
    wins+=+now
    draws+=+(g.winner===null)
    timeouts+=+g.timeout
    prior+=+then
    gained+=+(now&&!then)
    lost+=+(!now&&then)
    for(const other of rotations.get(g.seed))if(other.seat!==g.seat){
      entries++
      v11+=+(other.winner===g.seat)
    }
  }
  const n=selection.length
  return {n,maps:new Set(selection.map(g=>g.seed)).size,wins,draws,timeouts,losses:n-wins-draws,
    prior,gained,lost,v11,entries}
}

const css=String.raw`
:root{color-scheme:dark;--gold:#f5d196;--cool:#95e4cf;--warm:#ffafa1;--ink:#edf5f5;--hint:#acc2cc;--edge:#324b59;--slate:#152833}
*{box-sizing:border-box;min-width:0}
body{background:radial-gradient(ellipse 760px 470px at 42% 0%,#1c3a48,transparent),#0a1720;color:var(--ink);font:15px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;margin:0;overflow-wrap:anywhere}
main{width:min(1080px,93%);margin:auto;padding:26px 0 42px}
h1,h2,h3,p,dl,dd{margin:0}
h1,h2{color:#ffebc5;line-height:1.3;font-family:Georgia,"Songti SC",serif}
h1{font-size:clamp(20px,3vw,31px)}h2{font-size:21px}h3{font-weight:600;font-size:16px}
header,footer,.line,nav{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{padding-bottom:17px;border-bottom:1px solid var(--edge)}
header div{flex:1}header img{width:52px}
small,label,dt,footer,.note{font-size:13px;color:var(--hint)}
a,summary{color:var(--gold)}
button,select,input{font:inherit;color:inherit;background:#172f3e;border:1px solid #41616e;border-radius:7px;min-height:43px;cursor:pointer;padding:8px 12px}
button:hover,select:hover{border-color:var(--cool)}
:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
[aria-pressed=true]{color:var(--gold);border-color:var(--gold);background:#31404a;box-shadow:inset 0 -2px var(--gold)}
#specials,#filters,#totals,#change,#records{display:grid;gap:12px}
#specials{grid-template-columns:repeat(4,1fr)}
#specials button{text-align:left;border-radius:10px;padding:14px 16px;background:linear-gradient(135deg,#213f4b,#112431)}
#specials button:nth-child(3){background:linear-gradient(135deg,#35344b,#162432)}
#specials button:last-child{background:linear-gradient(135deg,#423b31,#1c2b36)}
#specials strong{font-size:25px;color:var(--gold)}
#specials span{display:block}#specials b{display:block;font-size:16px}
#specials small{display:block;margin-top:3px}
#specials em{font-style:normal;font-size:14px}
#specials .line{display:flex;margin:5px 0 8px;flex-wrap:wrap;gap:0 8px}
.track{height:5px;background:#45606c;border-radius:4px}
.track i{display:block;height:100%;background:var(--gold);border-radius:inherit}
.up{color:var(--cool)}.down{color:var(--warm)}.tie{color:var(--hint)}
main>.line{margin:22px 0 12px;flex-wrap:wrap}
#intro{margin:10px 0 6px}
summary{cursor:pointer;padding:4px 0 8px}
details p{font-size:14px;max-width:92ch;margin-bottom:8px}
nav{margin:20px 0 10px;gap:8px}nav button{flex:1}
#filters{grid-template-columns:repeat(4,1fr);gap:8px 12px}
select,input{width:100%;margin-top:3px;padding:7px;font-size:15px}
input{cursor:text}
#totals{grid-template-columns:1.35fr 1fr 1fr}
.panel,article{background:var(--slate);border:1px solid var(--edge);border-radius:10px}
.panel{padding:14px 16px}
.panel strong{color:#c3e5ff;font-size:27px}
.panel:first-child strong{color:var(--gold)}
.panel p{font-size:14px}
.panel .line{flex-wrap:wrap;gap:2px 8px}
#rules p,.note{color:var(--hint)}
#rule{margin-top:10px}
#tables{display:grid;grid-template-columns:1fr 1.1fr;align-items:start;gap:18px;margin:19px 0}
table{border-collapse:collapse;table-layout:fixed;width:100%;font-size:14px}
th,td{border-bottom:1px solid var(--edge);padding:9px 4px;text-align:right}
th:first-child{text-align:left;width:30%}
th{font-weight:500;color:#cfdee3}thead th{color:var(--gold)}
td small{display:block;font-size:12px}
td:nth-child(2){color:var(--gold)}
#change{grid-template-columns:2fr 1fr;align-items:end}
#records{margin:14px 0}
.meta{border-radius:10px 10px 0 0;background:#1f3947;display:flex;gap:4px 15px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:10px 14px;font-size:13px}
.meta b{color:var(--gold)}
.match{display:grid;align-items:center;grid-template-columns:1.6fr 1.2fr 1fr .85fr .85fr;gap:6px 16px;padding:11px 14px}
.match+.match{border-top:1px solid var(--edge)}
.match strong{color:#d5e6eb}.match small{margin-right:5px}
#more{width:100%}
#empty{text-align:center;margin-top:18px}
footer{border-top:1px solid var(--edge);margin-top:24px;padding-top:14px}
@media(max-width:860px){
#specials,#filters{grid-template-columns:1fr 1fr}
#tables{grid-template-columns:1fr}
#totals{grid-template-columns:1fr 1fr}
.panel:first-child{grid-column:1/-1}
.match{grid-template-columns:1.5fr 1.2fr 1fr 1fr 1fr;gap:4px 8px}
.match small{display:block}
}
@media(max-width:570px){
header img{width:35px}header{gap:7px;padding-bottom:12px}
main{padding-top:14px}
h2{font-size:18px}
main>.line{margin:16px 0 8px;gap:6px 12px}
nav{gap:5px}button,nav button{font-size:14px;padding:6px}
#specials,#totals,#change{gap:7px}
#specials button,.panel{padding:10px}
#specials b{font-size:14px}#specials strong,.panel strong{font-size:22px}
#specials .line{margin:2px 0 5px}
#specials small,header small,#specials em{font-size:12px}
#filters{gap:5px 8px}
select,input{font-size:14px}
#change{grid-template-columns:1fr 1fr}
.match{grid-template-columns:1.3fr 1fr 1fr;font-size:14px;padding:9px 10px}
.match span:nth-child(2){grid-column:span 2;text-align:right}
.match small{display:block}
.meta{padding:8px 10px;gap:3px 10px}
#tables{gap:10px}
th,td{padding:7px 2px}th:first-child{width:28%}
table{font-size:13px}td small{font-size:11px}
}
`

function dashboard(games,clans,compare){
  const $=id=>document.getElementById(id)
  let zh=true,sides=3,fields={race:'4',victory:'eliminate'},limit=12
  const t=(cn,en)=>zh?cn:en
  const version=n=>n===2?'V12.2':'V12.3'
  const name=i=>clans[i][zh?'zh':'en']
  const side=n=>[,,t('双人对战','Duels'),t('三方混战','Three-way'),t('四方混战','Four-way')][n]
  const mode=k=>k==='war'?t('战略','War'):t('经营','City')
  const fog=k=>({all:t('全迷雾','Full fog'),partial:t('局部迷雾','Partial fog'),off:t('无雾','Clear')})[k]
  const objective=k=>k==='eliminate'?t('全歼','Elimination'):t('击败领主','Defeat lords')
  const size=k=>k===3?'33 × 25':'41 × 31'
  const caps=k=>k==='open'?t('不限次','Uncapped'):k.replace('+',' / ')
  const richness=n=>[null,t('贫瘠','Sparse'),t('普通','Normal'),t('富饶','Rich')][n]
  const seat=i=>t('第 '+(i+1)+' 席','Seat '+(i+1))
  const count=(n,m)=>t(m+' 图 · '+n+' 局',m+' maps · '+n+' games')
  const rate=(a,b)=>b?Number((100*a/b).toFixed(1))+'%':'—'
  const outcome=(g,w)=>w===null?'draw':w===g.seat?'win':'loss'
  const result=k=>({win:t('胜','Win'),loss:t('负','Loss'),draw:t('平','Draw')})[k]
  function gap(n,d){
    const x=d?Number((100*n/d).toFixed(1)):0
    return '<em class="'+(x>0?'up':x<0?'down':'tie')+'">'+(x>0?'+':'')+x+t(' 个百分点',' pp')+'</em>'
  }
  const groups=[
    ['tide3',3,{race:'4',victory:'eliminate'}],
    ['tide4',4,{race:'4'}],
    ['dusk4',4,{race:'1'}],
    ['duel',2,{}]
  ]
  function headings(){
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 对战报告','Mistvale · Match report')
    $('language').textContent=t('English','中文')
    $('scope').textContent='V12.4 × V11  ·  '+count(games.length,new Set(games.map(g=>g.seed)).size)
    $('focus').textContent=t('重点对局','Focus groups')
    $('tip').textContent=t('选择一组查看详情','Choose a group for details')
    $('specials').innerHTML=groups.map(([id,n],i)=>{
      const title=[t('海族 · 三方全歼','Tidekin · 3-way elimination'),t('海族 · 四方混战','Tidekin · 4-way'),
        t('亡灵 · 四方混战','Duskborn · 4-way'),t('六族 · 双人对战','All factions · Duels')][i]
      const c=compare(games,games.filter(g=>g.group===id))
      return '<button value="'+id+'"><b>'+title+'</b><span class="line"><strong>'+rate(c.wins,c.n)+'</strong>'+
        gap(c.wins-c.prior,c.n)+'</span><span class="track"><i style="width:'+rate(c.wins,c.n)+'"></i></span>'+
        '<small>V12.4　'+c.wins+' / '+c.n+'</small><small>'+version(n)+'　'+c.prior+' / '+c.n+'</small></button>'
    }).join('')
    $('intro').textContent=t('卡片显示 V12.4 的胜率及与旧版的差值。每局一席挑战者，其余各席由 V11 独立指挥，互为敌手。每张图轮换全部席位。',
      'Each card shows the V12.4 win rate and its change from the earlier version. V11 controls every opposing army independently. All sides are rivals. The challenger rotates through every seat.')
    $('method').textContent=t('统计口径与评测范围','Scoring and scope')
    $('paired').textContent=t('同图比较使用相同开局、种族和座次。双人对照为 V12.2，多人对照为 V12.3。未更换策略的多人席位沿用同一局记录。重点对局的四张卡片始终展示完整分组。',
      'The comparison uses the same map, faction and turn order. Duels use V12.2 and multiplayer uses V12.3 as the baseline. Multiplayer seats with unchanged controllers reuse the same match record. The four cards always show complete groups.')
    $('draws').textContent=t('超时等未决局对各方均计平，计入分母。全歼战中领主阵亡后，所有阵营的残军沿用同一套指挥。经营图还需达成建筑或工程要求。交易会消耗一次城镇操作。',
      'Unresolved games, including timeouts, count as draws for every seat and remain in the denominator. After a lord falls in elimination, all surviving armies without a lord use the same fallback. City maps also require construction or projects. A trade consumes one town action.')
    $('caution').textContent=t('样本为 33×25 与 41×31 的单层随机图，重点覆盖海族和亡灵。双人仅测击败领主。不同场景可能重叠，同图各席相关，少量对局的胜率波动较大。',
      'These single-layer random maps measure 33×25 or 41×31 and emphasize Tidekin and Duskborn. Duels cover only lord defeat. Scenarios overlap, seats on a map are related and small samples may vary widely.')
    $('sides').setAttribute('aria-label',t('参赛方数','Army count'))
    $('byRace').textContent=t('种族胜率','Faction win rates')
    $('byScene').textContent=t('场景胜率','Scenario win rates')
    $('reset').textContent=t('重置筛选','Reset filters')
    $('history').textContent=t('对局记录','Match records')
    $('more').textContent=t('再显示 12 张地图','Show 12 more maps')
    $('empty').textContent=t('没有符合条件的记录，请调整筛选。','No matches. Try changing the filters.')
    $('foot').textContent=t('雾河战记 · 离线战报','Mistvale · Offline results')
    $('top').textContent=t('回到顶部 ↑','Back to top ↑')
    filters()
  }
  function filters(){
    $('sides').innerHTML=[2,3,4].map(n=>'<button value="'+n+'" aria-pressed="'+(sides===n)+'">'+side(n)+'</button>').join('')
    const set=games.filter(g=>g.sides===sides)
    function options(id,text,label,values){
      const items=values??[...new Set(set.map(g=>g[id]))].sort()
      return '<label>'+text+'<select id="'+id+'"><option value="">'+t('全部','All')+'</option>'+
        items.map(k=>'<option value="'+k+'"'+(fields[id]===String(k)?' selected':'')+'>'+label(k)+'</option>').join('')+'</select></label>'
    }
    $('filters').innerHTML=options('race',t('挑战种族','Challenger faction'),name)+options('victory',t('目标','Objective'),objective)+
      options('mode',t('玩法','Mode'),mode)+options('fog',t('迷雾','Visibility'),fog)+
      options('budget',t('城镇操作 / 交易','Town actions / trades'),caps)+options('richness',t('资源','Resources'),richness)+
      options('size',t('地图尺寸','Map size'),size)+options('seat',t('挑战席位','Challenger seat'),seat)
    const labels={gained:t('新增胜局','New wins'),lost:t('丢失胜局','Wins lost'),win:result('win'),draw:result('draw'),loss:result('loss')}
    $('change').innerHTML=options('result',t('只筛选下方记录','Records only'),k=>labels[k],Object.keys(labels))+
      '<label>'+t('地图种子','Map seed')+'<input id="seed" type="search" inputmode="numeric" maxlength="10" placeholder="'+t('搜索','Search')+'"></label>'
    $('seed').value=fields.seed||''
    paint()
  }
  function totals(c){
    const ref=version(sides)
    $('subtitle').textContent=side(sides)+' · '+count(c.n,c.maps)
    const card=(label,pct,note)=>'<div class="panel"><div class="line"><h3>'+label+'</h3><strong>'+pct+'</strong></div><p>'+note+'</p></div>'
    const counts=t(c.wins+' 胜 · '+c.draws+' 平 · '+c.losses+' 负',c.wins+' wins · '+c.draws+' draws · '+c.losses+' losses')
    const diff=t('新增 '+c.gained+' 胜 · 丢失 '+c.lost+' 胜',c.gained+' wins gained · '+c.lost+' wins lost')
    $('totals').innerHTML=card(t('V12.4 实战','V12.4 in play'),rate(c.wins,c.n),counts+'<br><small>'+
        t('V11 任一席取胜 '+c.losses+' 局 · 超时 '+c.timeouts+' 局','Any V11 win '+c.losses+' · Timeouts '+c.timeouts)+'</small>')+
      card(ref+t(' 同席',' paired'),rate(c.prior,c.n),c.prior+' / '+c.n+'<br><small>'+diff+'</small>')+
      card(t('V11 每席','V11 per seat'),rate(c.v11,c.entries),c.v11+' / '+c.entries+'<br><small>'+
        t('同种族、同座次','Same faction and seat')+'</small>')
    $('rule').textContent=t('实战统计本局谁赢。V11 每席胜率取同图轮换挑战者后，由 V11 指挥所选种族与座次的胜局数，除以其参赛席次。每个四方挑战席对应 3 次 V11 同席对照。',
      'Match results count who won each game. The V11 rate uses the same faction and seat when V11 commands it in other rotations. Each four-way challenger seat has three such V11 entries.')
  }
  function tables(rows){
    const header='<thead><tr><th scope="col">'+t('分组','Group')+'</th><th scope="col">V12.4</th><th scope="col">'+
      version(sides)+'</th><th scope="col">'+t('V11 每席','V11 / seat')+'</th></tr></thead>'
    function row(label,g){
      const c=compare(games,g)
      const cell=(wins,n)=>'<td>'+rate(wins,n)+'<small>'+wins+' / '+n+'</small></td>'
      return '<tr><th scope="row">'+label+'</th>'+cell(c.wins,c.n)+cell(c.prior,c.n)+cell(c.v11,c.entries)+'</tr>'
    }
    function table(groups){
      const list=groups.flatMap(([label,fn])=>{const g=rows.filter(fn);return g.length?[row(label,g)]:[]})
      return header+'<tbody>'+list.join('')+row(t('全部','All'),rows)+'</tbody>'
    }
    $('races').innerHTML=table(clans.map((_,i)=>[name(i),g=>g.race===i]))
    const full=g=>g.fog==='all',one=g=>g.budget==='1+1',open=g=>g.budget==='open'
    const city=g=>g.mode==='city',sweep=g=>g.victory==='eliminate'
    $('scenarios').innerHTML=table([
      [fog('all'),full],[t('局部或无雾','Partial or clear'),g=>!full(g)],
      [t('限额 1 / 1','Caps 1 / 1'),one],[t('不限次','Uncapped'),open],
      [t('全雾 1 / 1','Full fog 1 / 1'),g=>full(g)&&one(g)],
      [t('全雾 2 / 1','Full fog 2 / 1'),g=>full(g)&&g.budget==='2+1'],
      [t('全雾 3 / 2','Full fog 3 / 2'),g=>full(g)&&g.budget==='3+2'],
      [t('全雾不限次','Full fog uncapped'),g=>full(g)&&open(g)],
      [mode('city'),city],[objective('eliminate'),sweep],[t('经营全歼','City elimination'),g=>city(g)&&sweep(g)],
      [t('全雾经营全歼','Full fog city elimination'),g=>full(g)&&city(g)&&sweep(g)]
    ])
  }

  function paint(){
    for(const b of $('specials').children){
      const [,n,criteria]=groups.find(([id])=>b.value===id)
      const active=n===sides&&Object.keys(criteria).every(k=>fields[k]===criteria[k])&&
        Object.keys(fields).every(k=>!fields[k]||k==='result'||k==='seed'||k in criteria)
      b.setAttribute('aria-pressed',String(active))
    }
    const conditions=Object.entries(fields).filter(([k,v])=>v&&k!=='result'&&k!=='seed')
    const rows=games.filter(g=>g.sides===sides&&conditions.every(([k,v])=>String(g[k])===v))
    totals(compare(games,rows))
    tables(rows)
    const list=rows.filter(g=>{
      if(fields.seed&&!String(g.seed).startsWith(fields.seed))return false
      const now=outcome(g,g.winner),old=outcome(g,g.prior)
      if(fields.result==='gained')return old!=='win'&&now==='win'
      if(fields.result==='lost')return old==='win'&&now!=='win'
      return !fields.result||fields.result===now
    })
    function row(g){
      const badge=w=>{
        const res=outcome(g,w)
        return '<b class="'+({win:'up',loss:'down',draw:'tie'})[res]+'">'+result(res)+'</b>'
      }
      const winner=g.winner===null?(g.timeout?t('超时','Timeout'):result('draw')):seat(g.winner)
      return '<div class="match"><strong>'+seat(g.seat)+' · '+name(g.race)+'</strong><span>'+badge(g.prior)+
        ' → '+badge(g.winner)+'</span><span><small>'+t('胜者','Winner')+'</small>'+winner+'</span><span><small>'+
        t('回合','Rounds')+'</small>'+g.rounds+'</span><span><small>'+t('己方阵亡','Casualties')+'</small>'+g.losses+'</span></div>'
    }
    const maps=new Map()
    for(const g of list){
      if(!maps.has(g.seed))maps.set(g.seed,[])
      maps.get(g.seed).push(g)
    }
    $('hint').textContent=version(sides)+' → V12.4 · '+count(list.length,maps.size)+t('。回合与阵亡取自 V12.4 对局。','. Rounds and losses are from V12.4.')
    $('records').innerHTML=[...maps.values()].slice(0,limit).map(gs=>{
      const g=gs[0]
      return '<article><div class="meta"><b>#'+g.seed+'</b><span>'+
        [size(g.size),mode(g.mode),objective(g.victory),fog(g.fog),richness(g.richness),caps(g.budget)].join(' · ')+
        '</span></div>'+gs.map(row).join('')+'</article>'
    }).join('')
    $('empty').hidden=!!list.length
    $('more').hidden=maps.size<=limit
  }
  function select(n,options={}){
    sides=n;fields={...options};limit=12
    filters()
  }
  $('specials').onclick=e=>{
    const group=groups.find(([id])=>id===e.target.closest('button')?.value)
    if(group)select(group[1],group[2])
  }
  $('sides').onclick=e=>{
    const b=e.target.closest('button')
    if(b)select(+b.value)
  }
  $('filters').onchange=$('change').oninput=e=>{
    fields[e.target.id]=e.target.value
    limit=12
    paint()
  }
  $('language').onclick=()=>{zh=!zh;headings()}
  $('reset').onclick=()=>select(sides)
  $('more').onclick=()=>{limit+=12;paint()}
  headings()
}

export function page(test,baseline){
  const games=extract(test,baseline)
  const json=object=>JSON.stringify(object).replaceAll('<','\\u003c')
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="test-sha256" content="${sha(test)}">
<meta name="baseline-sha256" content="${sha(baseline)}">
<title>雾河战记 · 对战报告</title>
<style>${css}</style>
</head>
<body>
<main id="start">
<header><img src="data:image/svg+xml;base64,${crest}" alt="">
  <div><h1 id="title"></h1><small id="scope"></small></div>
  <button id="language"></button>
</header>
<div class="line"><h2 id="focus"></h2><small id="tip"></small></div>
<div id="specials" role="group" aria-labelledby="focus"></div>
<p id="intro"></p>
<details id="rules"><summary id="method"></summary><p id="paired"></p><p id="draws"></p><p id="caution"></p></details>
<nav id="sides"></nav>
<div id="filters"></div>
<div class="line"><h2 id="subtitle" aria-live="polite"></h2><button id="reset"></button></div>
<div id="totals"></div>
<p id="rule" class="note"></p>
<div id="tables">
  <details open><summary id="byRace"></summary><table id="races" aria-labelledby="byRace"></table></details>
  <details open><summary id="byScene"></summary><table id="scenarios" aria-labelledby="byScene"></table></details>
</div>
<div class="line"><h2 id="history"></h2><small id="hint" aria-live="polite"></small></div>
<div id="change"></div>
<section id="records" aria-labelledby="history"></section>
<p id="empty" hidden></p>
<button id="more" hidden></button>
<footer><span id="foot"></span><a href="#start" id="top"></a></footer>
</main>
<script>(${dashboard.toString()})(${json(games)},${json(clans)},${compare.toString()})</script>
</body>
</html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const [mode,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&['--write','--verify'].includes(mode),'Use --write or --verify')
  const html=page(src(new URL('test.jsonl',dir)),src(new URL('baseline.jsonl',dir)))
  const file='Mistvale-V12.4.html'
  output(new URL('../release/'+file,import.meta.url),html,mode)
  console.log(mode,file,sha(html))
}
