// Standalone report. Summaries and traces are derived only from recorded games.
// V13.5 self play is one shared game per map. Seats are paired observations,
// never additional independent simulations.
import assert from 'node:assert/strict'
import {panel,json,schedule,rival} from './mistvale-v137-panels.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {output,sha,src} from './mistvale-parallel.mjs'
import '../games/mistvale/units.js'

const panels=['final','stress','transfer']
const key=g=>g.config.seed+'/'+g.seat
const lookup=games=>{
  const entries=new Map(games.map(g=>[key(g),g]))
  assert.equal(entries.size,games.length,'Repeated map / seat pair')
  return entries
}

function summary({seat,result:r}){
  assert.equal(r.winner===null,r.reason==='timeout')
  const others=xs=>xs.reduce((sum,x,i)=>i===seat?sum:sum+x,0)
  return {outcome:r.winner===seat?'win':r.winner===null?'timeout':'loss',
    round:r.rounds,exit:r.outAt[seat],hp:r.hp[seat],enemy:others(r.hp),
    lord:r.lordHP[seat],lost:r.losses[seat],alive:r.survivors[seat],opponents:others(r.survivors)}
}

// Record observed durations, including pauses. A restarted plan or a gap
// in the trace begins a new block even if it has the same name.
export function timeline(trace=[]){
  const blocks=[]
  for(const {round,plan,arm,start,pause} of trace){
    assert.ok(Number.isSafeInteger(round)&&round>0)
    assert.match(plan,/^[a-zA-Z0-9_-]+$/)
    assert.match(arm,/^[a-zA-Z0-9_-]+$/)
    let b=blocks.at(-1)
    if(b)assert.ok(round>b.end,'Multiple or out-of-order plans for one turn')
    if(!b||plan!==b.plan||round!==b.end+1||plan!=='base'&&start!==b.start){
      b={plan,start,first:round,end:round,steps:[]}
      blocks.push(b)
    }
    b.end=round
    const last=b.steps.at(-1)
    if(last&&last.arm===arm&&last.pause===!!pause)last.end=round
    else b.steps.push({arm,pause:!!pause,first:round,end:round})
  }
  return blocks
}

// Kept self-contained for the browser. One sixth is an exact common unit
// for the 1, 2 or 3 other rotations in which a rival occupied this seat.
export function scores(rows){
  const percent=(x,n)=>Math.round(1000*x/n)/10||0
  const maps={}
  let wins=0,base=0,sixths=0
  for(const r of rows){
    const m=maps[r.seed]??={n:r.sides,games:0,wins:0,base:0,sixths:0}
    const w=Number(r.now.outcome==='win'),b=Number(r.old.outcome==='win')
    m.games++
    m.wins+=w
    m.base+=b
    m.sixths+=r.sixths
    wins+=w
    base+=b
    sixths+=r.sixths
  }
  const n=rows.length
  return {games:n,maps:Object.values(maps),wins,base,
    rate:percent(wins,n),baseline:percent(base,n),matchedRate:percent(sixths,n*6),
    gapPP:percent(wins*6-sixths,n*6),pairedGap:percent(wins-base,n)}
}

// Same map clusters, stratification, quantiles and seeds as evaluate() and
// paired(). Recompute for custom filter intersections, retaining all sampled
// seats of each map together. No score is averaged across report panels.
export function intervals(maps){
  if(maps.length<6)return {rateCI:null,gapCI:null,pairedCI:null}
  const strata=[2,3,4].map(n=>maps.filter(x=>x.n===n)).filter(xs=>xs.length)
  const rates=[],gaps=[],deltas=[]
  const next=x=>(Math.imul(1664525,x)+1013904223)>>>0
  const pct=(a,b)=>Math.round(1000*a/b)/10||0
  let a=1718632,b=131419
  for(let i=0;i<4000;i++){
    let n=0,wins=0,sixths=0,paired=0,change=0
    for(const part of strata)for(let j=0;j<part.length;j++){
      const x=part[Math.floor((a=next(a))/4294967296*part.length)]
      const y=part[Math.floor((b=next(b))/4294967296*part.length)]
      n+=x.games
      wins+=x.wins
      sixths+=x.sixths
      paired+=y.games
      change+=y.wins-y.base
    }
    rates.push(pct(wins,n))
    gaps.push(pct(6*wins-sixths,6*n))
    deltas.push(pct(change,paired))
  }
  function ci(a){
    a.sort((x,y)=>x-y)
    return a[99]===a[3900]?null:[a[99],a[3900]]
  }
  return {rateCI:ci(rates),gapCI:ci(gaps),pairedCI:ci(deltas)}
}

export function align(current,prior){
  const now=lookup(current),before=lookup(prior)
  assert.equal(now.size,before.size)
  const ref=current.map(g=>{
    const b=before.get(key(g))
    assert.ok(b,'Missing reference '+key(g))
    return b
  })
  const direct=evaluate(current).all,control=paired(current,ref).all
  const rows=current.map((t,i)=>{
    const {config:c,seat}=t
    let matches=0
    for(let j=0;j<c.sides;j++){
      const other=now.get(c.seed+'/'+j)
      assert.deepEqual(other.config,c)
      assert.equal(other.openingHash,t.openingHash)
      assert.equal(other.terrainHash,t.terrainHash)
      if(j!==seat&&other.result.winner===seat)matches++
    }
    const orders=Object.entries(t.actions).filter(([k])=>/^(council|reserveCorps)\//.test(k))
    const count=op=>orders.reduce((n,[k,v])=>n+(k.endsWith('/'+op)?v:0),0)
    return {seed:c.seed,sides:c.sides,race:c.races[seat],seat:seat+1,
      company:{build:count('build'),upgrade:count('upgrade'),hires:count('hireHero'),bonds:count('bond')},
      mode:c.mode,goal:c.victory,fog:c.fog,limit:c.townLimits?.actions??0,caps:c.townLimits?.train===1,
      buildings:c.buildings??0,size:c.size,project:c.project??'off',sixths:matches*6/(c.sides-1),
      old:summary(ref[i]),now:summary(t),blocks:timeline(t.trace)}
  })
  const v=scores(rows),ci=intervals(v.maps)
  assert.equal(v.maps.length,direct.maps)
  for(const k of ['wins','games','rate','matchedRate','gapPP'])assert.equal(v[k],direct[k],k)
  assert.equal(v.baseline,control.previousRate)
  assert.equal(v.pairedGap,control.gapPP)
  assert.deepEqual(ci,{rateCI:direct.rateCI,gapCI:direct.gapCI,pairedCI:control.gapCI})
  return rows
}

function collect(){
  const data={},hashes={},seeds=new Set(),terrain=new Set()
  const versions={base:new Set(),final:new Set()}
  for(const id of panels){
    function recorded(version){
      const file=id+'/'+version,a=panel(file),meta=json(file)
      hashes[file]=meta.sha
      assert.equal(meta.id,file)
      assert.equal(meta.rival,rival(id))
      assert.equal(meta.games,a.length)
      assert.equal(meta.wins,a.filter(x=>x.result.winner===x.seat).length)
      assert.equal(meta.timeouts,a.filter(x=>x.result.reason==='timeout').length)
      assert.match(meta.digest,/^[a-f0-9]{64}$/)
      versions[version].add(meta.digest)
      const map=lookup(a),jobs=schedule(id)
      assert.equal(map.size,jobs.length)
      return jobs.map(job=>{
        const t=map.get(key(job))
        assert.ok(t,'Missing scheduled record '+key(job))
        const {i,seat,config}=t
        assert.deepEqual({i,seat,config},job)
        if(version==='final')assert.ok(Array.isArray(t.trace),'Turn trace required')
        if(version==='base'&&id!=='transfer')assert.equal(t.actionsSHA256,map.get(config.seed+'/0').actionsSHA256)
        return t
      })
    }
    const current=recorded('final'),prior=recorded('base')
    for(const x of current)if(!x.seat){
      assert.ok(!seeds.has(x.config.seed)&&!terrain.has(x.terrainHash),'Repeated map')
      seeds.add(x.config.seed)
      terrain.add(x.terrainHash)
    }
    data[id]=align(current,prior)
  }
  for(const hashes of Object.values(versions))assert.equal(hashes.size,1,'Inconsistent controller between panels')
  const results=json('relay/audit'),relay={}
  for(const [id,digest] of Object.entries(results.files)){
    const rows=panel(id)
    assert.equal(json(id).sha,digest)
    assert.equal(rows.length,324)
    hashes[id]=digest
  }
  for(const key of ['all','standard','stress']){
    const {base,old,fixed,relay:now,outcomes,vsFixed,vsOld}=results[key]
    relay[key]={base,old,fixed,now,direct:outcomes.report.all,vsFixed,vsOld}
  }
  return {data,hashes,relay}
}

const style=`
:root{color-scheme:dark;--ground:#08191d;--panel:#112a30;--line:#35535a;--text:#ecf2ee;--muted:#b2c7c9;--gold:#f4d196;--win:#86e1bb;--loss:#ffa48d;--timeout:#ebc57d;--ref:#9bd0f4;--switch:#d7b7ff}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:radial-gradient(ellipse 970px 500px at 25% -140px,#27525b,transparent),var(--ground);font:15px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;color:var(--text);overflow-wrap:anywhere}
main{width:min(1170px,93%);margin:auto;padding:22px 0 36px}
header,footer,.between,.pager,.title{display:flex;align-items:center;gap:12px}
header img{width:56px}
header>div{flex:1}
h1,h2,h3,p,ol,ul,dl,dd,figure{margin:0}
h1,h2{font:600 clamp(22px,3.5vw,32px)/1.3 Georgia,"Songti SC",serif;color:#ffe4ae}
h2{font-size:21px}
h3{font-size:17px;font-weight:600}
p{margin-top:8px}
ol,ul{list-style:none;padding:0}
a,summary,.gold{color:var(--gold)}
small,footer,.note,dt{color:var(--muted);font:400 13px/1.5 "Segoe UI","Microsoft YaHei",sans-serif}
small{display:block}
button,select{display:block;font:inherit;color:var(--text);background:#132e36;border:1px solid #45636b;border-radius:7px;padding:8px 12px;min-height:44px;cursor:pointer}
button:hover:not(:disabled),select:hover{border-color:var(--win)}
button[aria-pressed=true]{background:linear-gradient(#34494d,#303f3e);color:var(--gold);border-color:var(--gold);box-shadow:inset 0 -2px var(--gold)}
button:disabled{opacity:.5;cursor:default}
button[hidden],[hidden]{display:none!important}
:focus-visible{outline:2px solid var(--win);outline-offset:3px}
header,footer,.between,.pager,.title{justify-content:space-between}
.between,.title{flex-wrap:wrap;gap:6px 12px}
footer{border-top:1px solid var(--line);padding-top:13px;margin-top:20px}
.panel{background:linear-gradient(120deg,#142e36,var(--panel));border:1px solid var(--line);border-radius:13px;padding:17px}
section,.gap{margin-top:16px}
nav,.filters,.scores,.grid,.steps,.faces,.counts,.groupGrid{display:grid;gap:10px}
nav,.scores,.counts,.groupGrid{grid-template-columns:repeat(3,minmax(0,1fr))}
nav{margin-top:20px}
nav button{text-align:left;padding:11px 16px}
nav b{font-size:17px;font-weight:600;display:block}
nav small{margin-top:3px}
nav button[aria-pressed=true] small{color:#f5ddb6}
.filters{grid-template-columns:.95fr .96fr 1.35fr auto;align-items:end}
label small{margin-bottom:5px}
select{width:100%;padding-right:2px}
.filters button,.plain{background:transparent}
.scores{gap:18px;margin-top:12px}
.scores article+article{padding-left:18px;border-left:1px solid var(--line)}
.scores strong{font-size:clamp(28px,3.2vw,39px);line-height:1.3}
.scores h3{font-size:16px}
.scores .between{align-items:baseline}
.scores p,.scores b{font-size:14px}
.track,.ribbon{display:flex;width:100%;border-radius:4px;background:#263d42;overflow:hidden}
.track{height:6px;margin:8px 0}
.track i,.ribbon i{display:block;background:currentColor}
.win{color:var(--win)}
.loss{color:var(--loss)}
.timeout{color:var(--timeout)}
.ref{color:var(--ref)}
.switch{color:var(--switch)}
details{margin-top:10px}
summary{cursor:pointer;padding:9px 0;min-height:44px}
details p{color:var(--muted);font-size:14px}
.grid{grid-template-columns:minmax(0, .89fr) minmax(0,1.11fr);align-items:start;gap:16px}
.counts{gap:8px}
.counts button{text-align:left;padding:8px 11px}
.counts b{display:block;font-size:24px;line-height:1.3}
.counts small{font-size:14px}
.counts [aria-pressed=true] small{color:var(--gold)}
.ribbon{height:13px;margin:12px 0}
.pager{gap:8px;margin:10px 0}
.pager button{min-width:44px;font-size:19px;padding:4px}
.pager b{flex:1;text-align:center}
.faces{grid-template-columns:1fr 1fr;gap:10px}
.faces article{padding:11px 13px;border:1px solid var(--line);border-radius:8px;background:#0c2228}
.faces article>strong{font-size:20px;display:block;margin-top:4px}
.faces p{font-size:14px;margin-top:5px}
.groupGrid button{padding:9px 12px;text-align:left}
.groupGrid small{display:inline}
.groupGrid b{font-size:17px}
#compare summary{font-weight:600}
#trace{border-top:1px solid var(--line);padding-top:15px}
#traceBar{height:15px}
#traceBar i+i{border-left:1px solid var(--ground)}
#traceBar .paused{background:repeating-linear-gradient(125deg,#ac9994 0 3px,#443d3b 3px 6px)}
#timeline>li{position:relative;padding:0 0 16px 18px;border-left:1px solid #47636b;margin-left:5px}
#timeline>li:last-child{padding-bottom:0;border-color:transparent}
#timeline>li:before{content:'';position:absolute;width:9px;height:9px;border:2px solid var(--panel);border-radius:50%;background:var(--plan);left:-7px;top:5px}
#timeline h3{color:var(--plan)}
.steps{gap:3px;margin-top:6px}
.steps li{display:grid;grid-template-columns:minmax(84px,1fr) 1.9fr minmax(56px,1fr);align-items:center;gap:6px;padding:5px 9px;background:#0b2128;border-radius:4px;font-size:14px}
.steps li small:last-child{text-align:right}
.steps li.paused{background:#352e2a;color:#ffd1ba}
#empty{padding:22px 0;font-size:17px}
@media(max-width:950px){
 .grid{grid-template-columns:1fr}
 .scores{gap:12px}
 .scores article+article{padding-left:12px}
 nav button{padding:9px}
}
@media(max-width:690px){
 main{padding:14px 0 24px}
 header{gap:6px}
 header img{width:38px}
 h1{font-size:clamp(18px,5.4vw,24px)}
 h2{font-size:19px}
 header button{padding:6px}
 nav{gap:5px;margin-top:14px}
 nav button{text-align:center;padding:7px 3px}
 nav b{font-size:15px}
 .filters{grid-template-columns:1.3fr .9fr auto;gap:6px 9px}
 .filters select{padding-left:5px;font-size:14px}
 .filters label:nth-child(2){grid-column:2/4}
 .filters label:nth-child(3){grid-column:1/3}
 .filters button{padding:7px}
 .panel{padding:13px}
 .scores{grid-template-columns:1fr 1fr;gap:11px}
 .scores article:first-child{grid-column:1/-1;padding-bottom:12px;border-bottom:1px solid var(--line)}
 .scores article:nth-child(2){border:none;padding:0}
 .scores h3{font-size:14px}
 .scores strong{font-size:25px}
 .scores article:first-child strong{font-size:30px}
 .scores article:not(:first-child) .between{display:block}
 .scores article:not(:first-child) b{display:block}
 small,.note,footer,dt{font-size:12px}
 .counts button{padding:8px 4px;text-align:center}
 .counts small{font-size:13px}
 .counts b{font-size:21px}
 .faces{gap:6px}
 .faces article{padding:8px}
 .faces p{font-size:13px}
 .groupGrid{grid-template-columns:1fr 1fr;gap:7px}
 .groupGrid button{padding:6px}
 .between,.title{gap:4px 8px}
 .steps li{font-size:13px;padding:5px 6px}
 nav small span{display:block}
}
`

function viewer(data,clans,relay,scores,intervals){
  const $=id=>document.getElementById(id)
  const text=(id,value)=>{$(id).textContent=value}
  let zh=true,panel='final',size='all',race='all',rule='all',filter='all',page=0,selection=[],cache=new Map()
  const t=(cn,en)=>zh?cn:en
  const pct=n=>n.toFixed(1)+'%'
  const sign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1)
  const points=n=>sign(n)+t(' 个百分点',' pp')
  const interval=(x,format=sign)=>x?'95% ['+x.map(format).join(', ')+']':t('区间不可估','No interval')
  const tone=x=>x&&x[0]>0?'win':x&&x[1]<0?'loss':''
  const faction=i=>clans[i][zh?'zh':'en']
  const outcomes=()=>({win:t('胜','Win'),timeout:t('超时','Timeout'),loss:t('负','Loss')})
  const sample=v=>t(v.maps.length+' 张图 · '+v.games+' 席',v.maps.length+' maps · '+v.games+' seats')
  const duration=n=>t(n+' 回合',n+(n===1?' turn':' turns'))
  const count=(xs,f)=>xs.reduce((a,x)=>a+Number(f(x)),0)
  function options(id,values,active){
    $(id).innerHTML=Object.entries(values).sort(([a],[b])=>Number(b==='all')-Number(a==='all')).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join('')
    $(id).value=active
  }
  const sizes=()=>({all:t('全部规模','All sizes'),2:t('双人','Duels'),3:t('三方','3-way'),4:t('四方','4-way')})
  const factions=()=>Object.fromEntries(clans.map((_,i)=>[i,faction(i)]))
  const rules=()=>({
    all:[t('全部规则','All rules'),()=>true],
    one:[t('操作 1 次 · 交易 1 次','1 action · 1 trade'),x=>x.limit===1],
    two:[t('操作 2 次 · 交易 1 次','2 actions · 1 trade'),x=>x.limit===2],
    caps:[t('分项限次','Category caps'),x=>x.caps],
    free:[t('不限次数','Uncapped'),x=>!x.limit],
    fog:[t('全迷雾','Full fog'),x=>x.fog==='all'],
    fogOne:[t('全雾 · 操作交易各 1 次','Full fog · 1 action, 1 trade'),x=>x.fog==='all'&&x.limit===1],
    partial:[t('局部迷雾','Partial fog'),x=>x.fog==='partial'],
    clear:[t('无迷雾','No fog'),x=>x.fog==='off'],
    city:[t('经营','City'),x=>x.mode==='city'],
    war:[t('战略','War'),x=>x.mode==='war'],
    eliminate:[t('全歼','Eliminate'),x=>x.goal==='eliminate'],
    leaders:[t('击败领主','Defeat lords'),x=>x.goal==='leaders'],
    buildings:[t('建造 6 座建筑','Six buildings'),x=>x.buildings===6],
    large:[t('41 × 31 地图','41 × 31 maps'),x=>x.size===4]
  })
  function comparison(){
    const key=$('relayPanel').value||'all'
    const {base,old,fixed,now,direct,vsFixed,vsOld}=relay[key]
    text('relayTitle',t('V13.7b 接力版 · 另一批新图','V13.7b Relay · Independent maps'))
    text('relayLabel',t('接力版复测范围','Relay test group'))
    options('relayPanel',{all:t('全部 108 张','All 108 maps'),standard:t('常规 72 张','72 standard maps'),
      stress:t('全迷雾压力测试 36 张','36 full-fog stress maps')},key)
    const card=(name,r,color)=>'<article><h3>'+name+'</h3><strong class="'+color+'">'+pct(Math.round(1000*r.wins/r.games)/10)+
      '</strong><small>'+r.wins+'/'+r.games+t(' 胜 · 超时 ',' wins · Timeouts ')+r.timeouts+'</small></article>'
    $('relayScores').innerHTML=card(t('V13.7b 接力版','V13.7b Relay'),now,'win')+
      card(t('V13.7 连携版','V13.7 Campaigner'),old,'ref')+card(t('第 16 回合固定启动','Fixed round 16'),fixed,'gold')
    text('relayNote',t('三组在同一批地图上分别对战 V13.5。接力版对手的同席胜率为 ','All three play V13.5 on identical maps. The matched rival rate against Relay is ')+
      pct(direct.matchedRate)+t('，胜率差为 ',' with a gap of ')+points(direct.gapPP)+' · '+interval(direct.gapCI)+
      t('。全席 V13.5 自对弈有 ','. All-seat V13.5 self-play had ')+base.wins+t(' 个获胜席位，',' winning seats and ')+base.timeouts+t(' 个超时席位。',' timed-out seats.'))
    text('relayGap',t('接力版相对连携版 ','Relay relative to Campaigner ')+points(vsOld.gapPP)+' · '+interval(vsOld.gapCI)+
      t('。相对固定方案 ','. Relative to the fixed plan ')+points(vsFixed.gapPP)+' · '+interval(vsFixed.gapCI))
  }
  $('relayPanel').onchange=comparison
  function overview(){
    comparison()
    const opponent=panel==='transfer'?'V13.1':'V13.5'
    document.documentElement.lang=zh?'zh-CN':'en'
    document.title=$('title').textContent=t('雾河战记 · 连携战报','Mistvale · Campaigner')
    text('subtitle',t('V13.7 · 离线对局复盘','V13.7 · Offline match report'))
    text('language',t('English','中文'))
    text('top',t('回到顶部 ↑','Back to top ↑'))
    text('foot',t('雾河战记 · V13.7','Mistvale · V13.7'))
    const titles={final:t('标准交手','Standard'),stress:t('极限交手','Stress'),transfer:t('更换对手','Transfer')}
    $('panels').setAttribute('aria-label',t('对战组','Match set'))
    $('panels').innerHTML=Object.entries(titles).map(([k,label])=>{
      const v=scores(data[k])
      return '<button value="'+k+'" aria-pressed="'+(k===panel)+'"><b>'+label+
        '</b><span>vs '+(k==='transfer'?'V13.1':'V13.5')+'</span><small>'+v.maps.length+t(' 张图',' maps')+
        ' <span>'+v.games+t(' 席',' seats')+'</span></small></button>'
    }).join('')
    text('intro',panel==='stress'?t('41 × 31 大地图，全迷雾、全歼、限制城镇操作。经营地图还要建成六座建筑并完成指定工程。',
      '41 × 31 maps with full fog, elimination and limited town actions. City maps also require six buildings and a project.'):
      panel==='transfer'?t('将其余各席固定为 V13.1，分别让 V13.7 和 V13.5 从相同座位出发。','Both V13.7 and V13.5 play the same openings against fixed V13.1 opponents.'):
      t('每局由 V13.7 控制一席，其他各方均由 V13.5 独立指挥。每张地图依次轮换所有座位。','V13.7 controls one seat against independent V13.5 opponents. Every map rotates through all seats.'))
    text('sizeLabel',t('参赛方数','Armies'))
    text('raceLabel',t('受控种族','Faction'))
    text('ruleLabel',t('地图规则','Rules'))
    text('reset',t('重置筛选','Reset'))
    options('size',sizes(),size)
    options('race',{all:t('全部种族','All factions'),...factions()},race)
    options('rule',Object.fromEntries(Object.entries(rules()).map(([k,x])=>[k,x[0]])),rule)
    text('headline',t('V13.7 对战 '+opponent,'V13.7 vs '+opponent))
    text('empty',t('当前组合没有记录，试试重置筛选。','No records match this combination. Reset the filters to see all games.'))
    text('method',t('同席对手和基准为什么不同？','Why are the two comparisons different?'))
    text('matching',t('同席胜率取自 V13.7 参与的对局。轮换座位后，统计对手使用相同种族、控制同一格开局时的胜率。先在每张图的每个座位求平均，再按筛选出的席次加权。多方混战中，所有对手合计胜场可能更多。',
      'The matched rate comes from games involving V13.7. Each seat averages the other rotations where a rival played that same seat and faction. Each selected seat carries equal weight. In a free-for-all, the combined opponents can win more games.'))
    text('baseline',panel==='transfer'?t('基准由 V13.5 替换 V13.7，其他各席仍由 V13.1 指挥。每条配对记录使用相同地图、座位和出手顺序。','For the baseline V13.5 replaces V13.7, with V13.1 still playing every other seat. The map, seat and turn order are fixed.'):
      t('基准来自单独的 V13.5 自对弈。每张图仅模拟一次，记录每个座位的结果。下方胜负变化以这些座位为基准，超时按席数计算。',
        'The baseline is separate V13.5 self-play. Each map is simulated once, recording every seat. Outcome changes below use these observations and count timeouts by seat.'))
    text('uncertainty',t('胜率分母包含超时。95% 区间对地图重采样 4,000 次，按参赛方数分层，同图席位一起抽取。少于六张图或上下界相同则不显示区间。胜率差按未取整的比例计算，区间包含零时不能确定谁更强。子组未做多重比较校正。',
      'Rates include timeouts. Intervals use 4,000 bootstrap samples by map, stratified by army count, keeping rotations together. Fewer than six maps or identical bounds yield no interval. Gaps use unrounded rates. Intervals containing zero do not establish an advantage. No multiple-comparison adjustment is applied.'))
  }
  function scoreboard(rows){
    const v=scores(rows),key=[panel,size,race,rule].join('/')
    if(!cache.has(key))cache.set(key,intervals(v.maps))
    const ci=cache.get(key)
    text('sample',sample(v))
    const name=panel==='transfer'?'V13.1':'V13.5'
    const bar=(color,value)=>'<div class="track '+color+'"><i style="width:'+value+'%"></i></div>'
    const card=(title,value,css,detail,note)=>'<article><h3>'+title+'</h3><div class="between"><strong class="'+css+'">'+pct(value)+
      '</strong>'+detail+'</div>'+bar(css,value)+'<small>'+note+'</small></article>'
    const gap=(d,c)=>'<b class="'+tone(c)+'">'+points(d)+'</b>'
    $('scores').innerHTML=card(t('连携版 V13.7','V13.7 Campaigner'),v.rate,'gold','<b>'+v.wins+'/'+rows.length+t(' 胜',' wins')+'</b>',interval(ci.rateCI,pct))+
      card(t('同席对手 ','Matched ')+name,v.matchedRate,'ref',gap(v.gapPP,ci.gapCI),t('胜率差 ','Gap ')+interval(ci.gapCI))+
      card(t('独立基准 V13.5','V13.5 baseline'),v.baseline,'switch',gap(v.pairedGap,ci.pairedCI),v.base+'/'+rows.length+t(' 胜 · 差值 ',' wins · Gap ')+interval(ci.pairedCI))
    text('scoreNote',t('两个差值均由 V13.7 胜率减去对应参照计算。'+(panel==='transfer'?'基准和连携版分别对战 V13.1。':'基准来自全席 V13.5 自对弈。'),
      'Both gaps show V13.7 minus the respective reference. '+(panel==='transfer'?'Both versions face V13.1 separately.':'The baseline is all-seat V13.5 self-play.')))
    text('groupsTitle',t('查看六个种族的表现','Compare all six factions'))
    text('groupHint',t('保留参赛方数和地图规则筛选。点按种族查看详情，差值相对 V13.5 基准。','Uses the selected army count and rules. Select a faction to inspect it. Gaps use the V13.5 baseline.'))
    const pool=subset(true)
    $('groupGrid').innerHTML=Object.entries(factions()).map(([key,label])=>{
      const g=scores(pool.filter(x=>x.race===Number(key)))
      return '<button value="'+key+'" aria-pressed="'+(race===key)+'" '+(g.games?'':'disabled')+'><span>'+label+'</span><div class="between"><b>'+
        (g.games?pct(g.rate):'—')+'</b><small>'+(g.games?points(g.pairedGap):'')+'</small></div><small>'+sample(g)+'</small></button>'
    }).join('')
  }
  function buckets(){
    const convert=(a,b)=>x=>x.old.outcome===a&&x.now.outcome===b
    return {
      rescue:[t('超时转胜','Now won'),'win',convert('timeout','win')],
      defeat:[t('超时转负','Now lost'),'loss',convert('timeout','loss')],
      unresolved:[t('仍然超时','Still timed out'),'timeout',convert('timeout','timeout')],
      fresh:[t('新增超时','New timeouts'),'timeout',x=>x.old.outcome!=='timeout'&&x.now.outcome==='timeout'],
      gained:[t('新增胜局','Wins gained'),'win',x=>x.old.outcome!=='win'&&x.now.outcome==='win'],
      lost:[t('流失胜局','Wins lost'),'loss',x=>x.old.outcome==='win'&&x.now.outcome!=='win'],
      reversal:[t('转败为胜','Loss to win'),'win',convert('loss','win')],
      held:[t('保住胜局','Wins kept'),'win',convert('win','win')],
      beaten:[t('仍然落败','Still lost'),'loss',convert('loss','loss')],
      paused:[t('有计划暂缓','Plan paused'),'switch',x=>x.blocks.some(b=>b.steps.some(s=>s.pause))],
      multiple:[t('使用多个计划','Multiple plans'),'switch',x=>new Set(x.blocks.filter(b=>b.plan!=='base').map(b=>b.plan)).size>1],
      all:[t('全部对局','All outcomes'),'gold',()=>true]
    }
  }
  function transitions(rows){
    const groups=buckets()
    const n=Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,count(rows,g[2])]))
    const old=n.rescue+n.defeat+n.unresolved,total=n.unresolved+n.fresh
    const groups1=['rescue','defeat','unresolved'],groups2=['fresh','gained','lost']
    text('flowTitle',t('从 V13.5 到 V13.7','V13.5 to V13.7'))
    text('flowSub',t('基准超时 '+old+' 席','Baseline timeouts · '+old))
    text('flowIntro',t('点按数字筛选右侧或下方的对局。','Select a count to inspect those games.'))
    const button=k=>'<button value="'+k+'" aria-pressed="'+(filter===k)+'" '+(n[k]?'':'disabled')+'><small>'+groups[k][0]+'</small><b class="'+groups[k][1]+'">'+n[k]+'</b></button>'
    $('strip').innerHTML=groups1.map(k=>'<i class="'+groups[k][1]+'" style="width:'+(old?100*n[k]/old:0)+'%"></i>').join('')
    $('timeoutCounts').innerHTML=groups1.map(button).join('')
    text('allResults',t('全部席位 · 包含上面的变化','All seats · includes changes above'))
    $('counts').innerHTML=groups2.map(button).join('')
    text('flowText',t('超时 '+old+' → '+total+' 席。新增胜局中，'+n.rescue+' 席原本超时，'+n.reversal+' 席原本落败。流失的胜局中，'+count(rows,x=>x.old.outcome==='win'&&x.now.outcome==='timeout')+' 席变为超时。',
      'Timeouts '+old+' → '+total+'. Gains include '+n.rescue+' former timeouts and '+n.reversal+' losses. Of the wins lost, '+
      count(rows,x=>x.old.outcome==='win'&&x.now.outcome==='timeout')+' became timeouts.'))
    text('filterLabel',t('查看对局','Inspect games'))
    options('filter',Object.fromEntries(['all',...Object.keys(n).filter(k=>k!=='all'&&n[k])].map(k=>[k,groups[k][0]+' · '+n[k]])),filter)
    selection=rows.filter(groups[filter][2])
    text('recordLabel',t('地图种子 · 座位 · 种族','Map seed · seat · faction'))
    options('record',Object.fromEntries(selection.map((x,i)=>[i,x.seed+' · '+t('第 '+x.seat+' 席','Seat '+x.seat)+' · '+faction(x.race)])),page)
    inspect()
  }

  function trace(blocks){
    const names={base:t('常规调度','Standard'),foundation:t('产业奠基','Foundation'),muster:t('集结','Muster'),veterans:t('精锐整备','Veterans'),
      momentum:t('连续推进','Momentum'),relief:t('驰援','Relief'),siege:t('围城','Siege'),
      reinforcement:t('补充兵力','Reinforcement'),spearhead:t('先锋突进','Spearhead'),
      council:t('会馆集结','Hall muster'),reserveCorps:t('英雄援军','Hero reserves')}
    const arms={base:t('常规调度','Standard'),industry:t('发展产业','Industry'),arsenal:t('整备装备','Arsenal'),
      lock:t('封锁城堡','Castle blockade'),column:t('纵队增援','Reinforce'),fund:t('筹措军费','Mobilize funds'),
      flank:t('侧翼推进','Flank'),burst:t('集火领主','Focus fire'),drill:t('进攻军令','Charge'),
      ward:t('防守军令','Hold fast'),raid:t('突袭','Raid'),storm:t('强攻','Storm'),
      hall:t('优先扩建会馆','Prioritize hall upgrades'),company:t('招募与组合','Hire and pair'),veteran:t('继续招募与组合','Continue hiring and pairing')}
    const colors={base:'#aec3cc',foundation:'#f1cb88',muster:'#abdfac',veterans:'#d4aff5',
      momentum:'#8bdcf5',relief:'#a4ded9',siege:'#fbac90',reinforcement:'#ebc8ad',spearhead:'#ffb0b9',
      council:'#b6daa1',reserveCorps:'#ebaed9'}
    const span=b=>b.end-b.first+1
    const range=b=>t('第 ','R')+b.first+(b.end===b.first?'':'–'+b.end)+t(' 回合','')
    const total=blocks.reduce((n,b)=>n+span(b),0)
    const pauses=blocks.reduce((n,b)=>n+b.steps.reduce((m,a)=>m+(a.pause?span(a):0),0),0)
    const changes=blocks.filter((b,i)=>i&&b.first===blocks[i-1].end+1&&b.plan!==blocks[i-1].plan).length
    text('traceTitle',t('V13.7 逐回合计划','V13.7 turn plans'))
    text('traceSummary',t('记录 '+total+' 回合 · 切换 '+changes+' 次 · 暂缓 '+pauses+' 回合',
      total+' turns logged · '+changes+' switches · '+pauses+' paused'))
    $('traceBar').hidden=!total
    $('traceBar').innerHTML=blocks.flatMap(b=>b.steps.map(s=>'<i class="'+(s.pause?'paused':'')+'" style="width:'+
      100*span(s)/total+'%;color:'+(colors[b.plan]??'#ddd')+'" title="'+names[b.plan]+' · '+range(s)+'"></i>')).join('')
    text('traceNote',!total?t('该席没有可用的计划记录。','No plan was recorded for this seat.'):
      t('色条按有记录的回合排列，斜纹表示暂缓。每段显示实际记录时长。计划会根据局面调整，列出的阶段不保证已执行某条命令。',
        'The strip shows recorded turns in order. Stripes mark pauses. Durations reflect the log. A planned stage does not guarantee any specific command.'))
    $('timeline').innerHTML=blocks.map(b=>'<li style="--plan:'+(colors[b.plan]??'#ddd')+'"><div class="between"><h3>'+
      (names[b.plan]??b.plan)+'</h3><small>'+range(b)+' · '+duration(span(b))+'</small></div>'+
      (b.plan==='base'&&b.steps.length===1&&!b.steps[0].pause&&b.steps[0].arm==='base'?'':'<ul class="steps">'+b.steps.map(s=>
        '<li class="'+(s.pause?'paused':'')+'"><small>'+range(s)+'</small><span>'+(s.pause?t('暂缓 · ','Paused · '):'')+
        (arms[s.arm]??s.arm)+'</span><small>'+duration(span(s))+'</small></li>').join('')+'</ul>')+'</li>').join('')
  }
  function inspect(){
    const r=selection[page],names=outcomes(),tags=rules()
    const {build,upgrade,hires,bonds}=r.company
    $('companyOrders').hidden=!r.blocks.some(b=>['council','reserveCorps'].includes(b.plan))
    text('companyOrders',t('英雄计划实际指令 · 建造 '+build+' 次 · 升级 '+upgrade+' 次 · 招募 '+hires+' 次 · 组合 '+bonds+' 次',
      'Hero plan orders · Built '+build+' · Upgraded '+upgrade+' · Hired '+hires+' · Paired '+bonds))
    $('record').value=String(page)
    $('back').disabled=page===0
    $('next').disabled=page+1>=selection.length
    $('back').setAttribute('aria-label',t('上一局','Previous game'))
    $('next').setAttribute('aria-label',t('下一局','Next game'))
    text('counter',(page+1)+' / '+selection.length)
    text('caseTitle',faction(r.race)+' · '+sizes()[r.sides]+t(' · 第 '+r.seat+' 席',' · Seat '+r.seat))
    text('seed',t('种子 ','Seed ')+r.seed)
    const scenario=[r.size===4?'41 × 31':'33 × 25',tags[r.mode][0],tags[r.goal][0],
      tags[{all:'fog',off:'clear',partial:'partial'}[r.fog]][0],
      r.limit?t('操作 '+r.limit+' 次 · 交易 1 次',r.limit+' action'+(r.limit>1?'s':'')+' · 1 trade'):tags.free[0]]
    if(r.caps)scenario.push(tags.caps[0])
    if(r.mode==='city'){
      scenario.push(t(r.buildings+' 座建筑',r.buildings+' buildings'))
      if(r.project!=='off')scenario.push({trade:t('贸易工程','Trade project'),beacon:t('信标工程','Beacon project'),
        either:t('任选工程','Either project')}[r.project])
    }
    text('scenario',scenario.join(' · '))
    const card=(heading,x)=>'<article><small>'+heading+'</small><strong class="'+x.outcome+'">'+names[x.outcome]+
      '</strong><p>'+t('终局回合 ','Last round ')+x.round+'</p>'+
      (x.exit!==null&&x.exit<x.round?'<small>'+t('出局回合 ','Eliminated ')+x.exit+'</small>':'')+
      '<small>'+t('存活 / 阵亡 ','Alive / lost ')+x.alive+' / '+x.lost+'</small><small>'+t('领主生命 ','Lord HP ')+x.lord+
      '</small><small>'+t('生命 ','HP ')+x.hp+' / '+x.enemy+'</small></article>'
    $('faces').innerHTML=card(t('V13.5 基准','V13.5 baseline'),r.old)+card(t('V13.7 连携版','V13.7 Campaigner'),r.now)
    text('caseNote',t('生命按终局的己方 / 其余各方合计显示。某一方可能在其他势力超时前就已出局。',
      'HP shows final totals for your seat / all rivals. A seat may already be out when the game times out.'))
    trace(r.blocks)
  }
  function subset(ignoreRace=false){
    const accepts=rules()[rule][1]
    return data[panel].filter(x=>(size==='all'||x.sides===+size)&&(ignoreRace||race==='all'||x.race===+race)&&accepts(x))
  }
  let current=[]
  function paint(){
    overview()
    current=subset()
    $('empty').hidden=!!current.length
    $('details').hidden=!current.length
    if(!current.length)return
    scoreboard(current)
    transitions(current)
  }
  function reset(){
    filter='all'
    page=0
    paint()
  }
  function change(k){
    filter=k
    page=0
    transitions(current)
  }
  $('language').onclick=()=>{zh=!zh;paint()}
  $('panels').onclick=e=>{
    const b=e.target.closest('button')
    if(!b||panel===b.value)return
    panel=b.value
    size=race=rule='all'
    reset()
    $('panels').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  $('size').onchange=e=>{size=e.target.value;reset()}
  $('race').onchange=e=>{race=e.target.value;reset()}
  $('rule').onchange=e=>{rule=e.target.value;reset()}
  $('reset').onclick=()=>{size=race=rule='all';reset()}
  $('groupGrid').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    race=b.value===race?'all':b.value
    reset()
    $('groupGrid').querySelector('[value="'+b.value+'"]').focus({preventScroll:true})
  }
  for(const id of ['timeoutCounts','counts'])$(id).onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    change(filter===b.value?'all':b.value)
    $(id).querySelector('[value="'+b.value+'"]').focus({preventScroll:true})
  }
  $('filter').onchange=e=>change(e.target.value)
  $('record').onchange=e=>{page=Number(e.target.value);inspect()}
  $('back').onclick=()=>{page--;inspect()}
  $('next').onclick=()=>{page++;inspect()}
  paint()
}

export function page({data,hashes,relay}){
  const crest=Buffer.from(src(new URL('../games/mistvale/art/crest.svg',import.meta.url))).toString('base64')
  const payload=JSON.stringify([data,globalThis.MV.clans.map(c=>c.name),relay]).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="data-sha256" content="${sha(JSON.stringify(hashes))}">
<title>雾河战记 · 连携战报</title><style>${style}</style></head>
<body><main id="start">
<header><img src="data:image/svg+xml;base64,${crest}" alt=""><div><h1 id="title"></h1><small id="subtitle"></small></div>
<button id="language"></button></header>
<nav id="panels"></nav>
<p id="intro" class="note"></p>
<div class="filters gap">
<label><small id="sizeLabel"></small><select id="size"></select></label>
<label><small id="raceLabel"></small><select id="race"></select></label>
<label><small id="ruleLabel"></small><select id="rule"></select></label>
<button id="reset" class="plain"></button>
</div>
<p id="empty" hidden role="status"></p>
<div id="details">
<section class="panel">
 <div class="title"><h2 id="headline"></h2><small id="sample" role="status"></small></div>
 <div class="scores" id="scores"></div><p class="note" id="scoreNote"></p>
 <details><summary id="method"></summary><p id="matching"></p><p id="baseline"></p><p id="uncertainty"></p></details>
 <details id="compare"><summary id="groupsTitle"></summary>
 <small id="groupHint"></small><div id="groupGrid" class="groupGrid gap"></div></details>
</section>
<div class="grid gap">
 <div class="panel">
  <div class="title"><h2 id="flowTitle"></h2><small id="flowSub"></small></div>
  <div class="ribbon" id="strip" aria-hidden="true"></div>
  <div class="counts" id="timeoutCounts"></div>
  <small class="gap" id="allResults"></small><div class="counts" id="counts"></div>
  <p id="flowText"></p><p id="flowIntro" class="note"></p>
  <div class="gap"><label><small id="filterLabel"></small><select id="filter"></select></label></div>
  <div class="gap"><label><small id="recordLabel"></small><select id="record"></select></label></div>
  <div class="pager"><button id="back">←</button><b id="counter"></b><button id="next">→</button></div>
 </div>
 <div class="panel">
  <div class="title"><h2 id="caseTitle" aria-live="polite"></h2><small id="seed"></small></div>
  <p id="scenario" class="note"></p>
  <div id="faces" class="faces gap"></div><p class="note" id="caseNote"></p>
  <section id="trace"><div class="title"><h2 id="traceTitle"></h2><small id="traceSummary"></small></div>
   <div id="traceBar" class="ribbon" aria-hidden="true"></div><p id="companyOrders"></p><p class="note" id="traceNote"></p><ol id="timeline" class="gap"></ol>
  </section>
 </div>
</div>
</div>
<section class="panel" id="relay">
 <div class="title"><h2 id="relayTitle"></h2><label><small id="relayLabel"></small><select id="relayPanel"></select></label></div>
 <div class="scores" id="relayScores"></div><p id="relayNote"></p><p class="note" id="relayGap"></p>
</section>
<footer><span id="foot"></span><a id="top" href="#start"></a></footer>
</main><script>(${viewer.toString()})(...${payload},${scores.toString()},${intervals.toString()})</script></body></html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const [mode,...extra]=process.argv.slice(2)
  assert.ok(['--write','--verify'].includes(mode)&&!extra.length,'Use --write or --verify')
  const html=page(collect())
  output(new URL('../release/Mistvale-V13.7.html',import.meta.url),html)
  console.log('Mistvale-V13.7.html',sha(html))
}
