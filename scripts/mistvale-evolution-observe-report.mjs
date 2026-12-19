// Offline, deterministic rendering of a completed development evaluation.
// Rebuild each vote and paired statistic from the frozen inputs before
// attaching any explanation. No action replay and no fitting here.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {report as paired} from './mistvale-evolution-campaign-stats.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {reference,home,code,disjoint} from './mistvale-evolution-observe-data.mjs'
import {frozen} from './mistvale-evolution-observe-fit.mjs'
import {scoreRow} from './mistvale-evolution-observe-eval.mjs'
import {predict} from './mistvale-evolution-observe-learn.mjs'

const families={same:'无分歧',axis:'进军方向',capital:'主城路线',build:'城镇建设',upgrade:'建筑升级',
  army:'招募兵种',hireHero:'雇用英雄',bond:'英雄传承',promote:'部队晋升',train:'训练',
  levelHero:'英雄升级',strike:'攻击目标'}
const names={
  exploredShare:'已探索地图占比',roughShare:'已知陆地中林地或高地占比',passAccess:'隘口可达度',
  ridgeAccess:'高地可达度',bridgeAccess:'桥梁可达度',landContact:'已知陆路接近度',
  directContact:'最近敌军接近度',passDensity:'已知陆路隘口密度',passLead:'隘口距离优势',
  ridgeLead:'高地距离优势',bridgeLead:'桥梁距离优势',ownGround:'我方地形攻击修正均值',
  enemyGround:'敌方地形攻击修正均值',ownBadGround:'我方不利地形占比',enemyBadGround:'敌方不利地形占比',
  ownCover:'我方地形闪避均值',enemyCover:'敌方地形闪避均值',ownPassGuard:'我方桥头或城墙前排数',
  enemyPassGuard:'敌方桥头或城墙前排数',ownHighFire:'我方高地远程数',enemyHighFire:'敌方高地远程数',
  ownReach:'我方平均射程',enemyReach:'敌方平均射程',closeSupport:'每人三格内友军数',isolatedShare:'三格内无友军占比',
  healerSupport:'两格内有治疗支援占比',screenLines:'可掩护的来袭路线数',frontContact:'全军平均接近度',
  lordContact:'领主最近敌军接近度',lordGuards:'领主相邻前排数',lordRisk:'领主受威胁强度',
  readyFire:'可用火力估计',hostileFire:'可见敌方火力估计',freeShots:'射程外单向攻击机会',
  shotOptions:'当前攻击机会',firingGround:'射击地形修正均值',peakFocus:'最高集火与目标生命比',
  peakDanger:'最高来袭火力与生命比',exposedShare:'暴露于敌方射程的部队占比',approachRisk:'敌军接近威胁均值',
  gold:'金币',income:'静态金币收入',wood:'木材',stone:'石材',gem:'宝石',crystal:'水晶',metal:'金属',
  actionsLeft:'城镇行动余量',buildLeft:'建造余量',tradeLeft:'交易余量',trainLeft:'训练余量',
  craftLeft:'制造余量',projectLeft:'工程余量',potion:'红莓药水库存',elixir:'疾风露库存',tailwind:'风行香库存',
  potionReady:'可制红莓药水',elixirReady:'可制疾风露',tailwindReady:'可制风行香',
  recruitCells:'可招募格数',troopOptions:'可招募兵种数',recruitFloor:'最低招募费用',recruitGap:'招募金币缺口',
  heroOptions:'可雇英雄数',heroFloor:'可选英雄最低费用',heroTroopPairs:'可同时补兵的英雄选择数',
  capitalReady:'可用主城升级数',upgradeOptions:'建筑升级选项数',upgradeGoldGain:'升级最高金币增产',
  marketLevel:'集市最高等级',marketReady:'可升级集市',marketGoldGain:'集市升级金币增产',
  marketGemGain:'集市升级宝石增产',marketGemSlack:'升级集市后宝石余缺',marketCrystalSlack:'升级集市后水晶余缺',
  marketGap:'集市升级材料缺口',marketGapGold:'补齐集市材料的报价',marketNextGap:'静态生产后集市缺口',
  marketCost:'集市升级材料折价',marketElixirConflict:'升级集市与制疾风露冲突'
}
for(const k of ['wood','stone','gem','crystal','metal'])names[k+'Income']=names[k]+'产量'

// The intercept and ordinary features stay in the sum. Spatial and
// economic displays show only the largest absolute individual effects.
export function explain(gate,x){
  const groups={original:0,space:0,budget:0},items={space:[],budget:[]}
  let score=0
  for(const [key,[center,scale,weight]] of Object.entries(gate.terms)){
    const [prefix,name]=key.split('/')
    const group=prefix==='space'||prefix==='budget'?prefix:'original'
    const value=x[key]??0
    const effect=Math.max(-3,Math.min(3,(value-center)*scale))*weight
    assert.ok(Number.isFinite(effect))
    groups[group]+=effect
    score+=effect
    if(group!=='original'&&effect!==0){
      assert.ok(Object.hasOwn(names,name),'Unknown observation '+key)
      items[group].push({name:names[name],key,value,center,scale,weight,effect})
    }
  }
  assert.equal(score,predict(gate,x))
  for(const k of Object.keys(items))items[k]=items[k].sort((a,b)=>Math.abs(b.effect)-Math.abs(a.effect)).slice(0,2)
  return {score,groups,items}
}

function proposal(M,p,family,race){
  const a=p.plan?.actions?.[0],x=p.x
  if(family==='axis'){
    if(p.name==='keep')return '按原计划行军'
    return (p.name==='redirect'?'转向另一处目标':'集中向当前目标推进')+' · '+x.span+' 回合'
  }
  if(!a)return p.name==='keep'?'延续原计划':'采用共享方案'
  const rank=type=>M.baseRank({type,side:0,...(race===1&&M.twilightType(type)?{twilight:true}:{})}).name.zh
  const branch=a.branch?' · 路线 '+a.branch:''
  if(a.kind==='economy'){
    if(a.op==='capital')return '主城走'+M.capitalPaths[a.type].name.zh+'路线'
    if(a.op==='train')return '训练 · '+M.economy.courses[a.type].name.zh
    const building=M.ecoBuildings[a.type]
    return (a.op==='upgrade'?'升级':'建造')+building.name.zh+branch
  }
  if(a.kind==='recruit')return '招募'+rank(a.type)
  if(a.kind==='promote')return '部队 '+a.id+' 晋升'+branch
  if(a.kind==='hireHero')return '雇用英雄 '+a.hero
  if(a.kind==='bond')return a.type?'传承'+rank(a.type)+branch:'恢复原职业'
  if(a.kind==='levelHero')return ({xp:'消耗经验',resources:'消耗物资',both:'消耗经验与物资'}[a.method]??a.method)+'升级'
  if(a.kind==='attack'||a.kind==='skill'){
    const mode=a.kind==='skill'?(M.skills[a.skill]?.name?.zh??'技能'):'攻击'
    return mode+' → '+(x.lord?'敌方领主':x.hero?'敌方英雄':'目标')+' '+a.target+
      (a.attack===undefined?'':' · 招式 '+(a.attack+1))
  }
  return families[family]??family
}

function seat(M,r,d,config,gate){
  const {i,players,seat,round,offset,ratings,results}=d
  const race=config.races[seat]
  const family=d.family.replace(/^edit-/,'')
  const row={i,players,seat,round,offset,results,ratings,group:r.group,
    family:families[family]??family,race:M.clans[race].name.zh,
    mode:config.mode==='city'?'经营':'战略',fog:({off:'无迷雾',all:'全图迷雾',partial:'局部迷雾'})[config.fog]??'局部迷雾',
    objective:'军事目标为'+(config.victory==='eliminate'?'全歼敌军':'击败敌方领主')}
  if(!r.menu)return row
  const {plans,choice}=r.menu,c=plans[0].x,x=r.x
  row.actions=[plans[0],plans[choice]].map(p=>proposal(M,p,family,race))
  row.terms=explain(gate,x)
  assert.equal(row.terms.score,ratings.observed.score)
  const near=x['space/directContact']
  row.near={troops:c.troops,foes:c.foes,gap:near?Math.round(1/near-1):null,
    guard:x['space/lordGuards'],support:x['space/closeSupport'],shots:x['space/shotOptions'],
    gold:x['budget/gold'],income:x['budget/income'],recruits:x['budget/troopOptions'],
    upgrades:x['budget/upgradeOptions']}
  return row
}

export function dataset(indices){
  assert.ok(Array.isArray(indices)&&indices.length&&new Set(indices).size===indices.length&&
    indices.every(i=>Number.isSafeInteger(i)&&i>0&&i<16384),'Expected distinct development batches')
  const {training,summary,dir,model,original}=frozen(1),M=runtime()
  const target=join(dir,'dev-'+indices.join('-'))
  const get=name=>read(join(target,name+'.json'))
  const book=get('summary'),decisions=get('decisions')
  const gates={legacy:reference().gate,ablation:original,observed:model.gate}
  const arms=['base','shared','legacy','ablation','observed']
  const spec={revision:version(['mistvale-evolution-observe-eval.mjs','mistvale-evolution-campaign-stats.mjs']),
    player:summary.model,training:digest(summary),gates:digest(gates),arms,indices,primary:'observedVsBase'}
  assert.deepEqual(get('protocol'),spec)
  assert.equal(book.decisions,digest(decisions))
  assert.equal(book.sources.length,indices.length)
  const holdout=[],rows=[]
  for(const [b,index] of indices.entries()){
    const {rows:batch,...signature}=read(join(home,'input',code,'dev-'+index+'.json'))
    const {env,book:source}=readPanel('dev',index)
    assert.deepEqual(signature,{split:'dev',index,code,origin:digest([source.key,source.hash]),hash:digest(batch)})
    assert.deepEqual(signature,book.sources[b])
    assert.equal(batch.length,108)
    for(const [j,r] of batch.entries()){
      const d=decisions[rows.length],task=env.input.tasks[j]
      assert.deepEqual(task,{i:r.i,players:r.players,seat:r.seat})
      const {row}=env.input.load(task)
      assert.equal(row.rival,'v1312')
      assert.equal(row.terrain,r.terrain)
      assert.equal(r.group,'dev-'+index)
      for(const k of ['menu','shared','base','id'])assert.deepEqual(r[k],source.rows[j][k])
      assert.deepEqual(scoreRow(r,gates),d)
      holdout.push(r)
      rows.push(seat(M,r,d,row.config,model.gate))
    }
  }
  assert.equal(holdout.length,decisions.length)
  assert.equal(disjoint(training,holdout),summary.maps+36*indices.length)
  const stats=paired(decisions,arms)
  const diagnostic=Object.fromEntries([...Map.groupBy(decisions,r=>r.family)].map(([k,group])=>[k,{
    seats:group.length,possible:group.filter(({results:r})=>r.base.win||r.shared.win).length,
    wins:Object.fromEntries(arms.map(a=>[a,group.filter(t=>t.results[a].win).length]))}]))
  const ceilings=decisions.filter(({results:r})=>r.base.win||r.shared.win).length
  assert.deepEqual(book,{...spec,sources:book.sources,stats,diagnostic,ceilings,decisions:digest(decisions)})
  return {target,data:{indices,stats,rows,training:summary.maps,key:book.player,hash:book.decisions,
    margins:Object.fromEntries(Object.entries(gates).map(([k,g])=>[k,g.margin]))}}
}

const shell=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>雾河战记 · 局势观察对照</title>
<style>
:root{--ink:#173830;--text:#233f38;--muted:#536c64;--rule:#dfe7df;--wash:#eff4ef;--jade:#08795c;--red:#ae4234;--amber:#d79c47}
*{box-sizing:border-box}body{margin:0;background:#f5f6f1;color:var(--text);font:14px/1.55 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
h1,h2,h3,p{margin:0}button,select{font:inherit;color:inherit;cursor:pointer}button{border:0;background:none}button:focus-visible,select:focus-visible{outline:3px solid #c8a04f;outline-offset:2px}
.wrap{max-width:1210px;padding:0 25px;margin:auto}header{background:#163d36;color:white;overflow:hidden}header .wrap{position:relative;padding-top:21px;padding-bottom:23px}
header svg{position:absolute;right:9%;top:-72px;width:365px;opacity:.25;pointer-events:none}header p{position:relative;color:#cee1d7;font-size:13px}header .kicker{color:#f4d797;letter-spacing:.1em;font-weight:600}
h1{font:700 28px/1.55 Georgia,"SimSun",serif;letter-spacing:1px;margin:3px 0}h2{font-size:18px;letter-spacing:.03em;color:var(--ink)}h3{font-size:15px}small,.sub{font-size:12px;color:var(--muted)}
.box{background:#fff;border:1px solid var(--rule);border-radius:12px;box-shadow:0 2px 4px #183a3105}
#overview{margin:17px 0 21px;padding:16px 20px 13px}.flex{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.tabs{display:flex;background:var(--wash);padding:3px;border-radius:8px}.tabs button{font-size:13px;padding:5px 12px;border-radius:6px}.tabs [aria-pressed=true]{background:#1b5446;color:white}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;text-align:right}td,th{padding:8px 11px;border-bottom:1px solid var(--rule)}th{font-size:12px;color:var(--muted);font-weight:500}
td:first-child,th:first-child{text-align:left}td:last-child,th:last-child{text-align:left}
#overview table{margin:6px 0 10px}#overview tbody tr:first-child{background:#eef6f0;font-weight:600}
.positive{color:var(--jade)}.negative{color:var(--red)}.band{display:inline-block;width:100px;height:13px;vertical-align:middle;margin-right:9px;position:relative}
.band:before{content:'';position:absolute;left:50%;height:13px;border-left:1px solid #899e96}.band i,.band b{position:absolute;display:block;border-radius:3px}
.band i{background:#96bfac;height:4px;top:5px}.band b{background:#135844;width:8px;height:8px;border-radius:50%;top:3px;transform:translateX(-50%)}
#caption{font-size:13px;color:var(--muted)}.filter{display:flex;flex-wrap:wrap;gap:9px;margin:12px 0}
label{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:13px}select{border:1px solid #cfdad0;border-radius:7px;background:white;padding:6px 9px;color:var(--ink)}
#reset{color:var(--jade);font-size:13px;text-decoration:underline;text-underline-offset:4px}
.grid{display:grid;grid-template-columns:292px minmax(0,1fr);gap:15px;align-items:start}
#list{max-height:710px;overflow:auto;padding:5px}#list button{display:block;width:100%;text-align:left;border-radius:9px;border:1px solid transparent;padding:10px 11px}
#list button+button{margin-top:2px}#list button:hover{background:#f5f7f3}#list [aria-current=true]{background:#e9f3ed;border-color:#90b9a4}
#list button .flex{gap:4px}#list strong{font-size:14px}#list small{display:block;margin-top:3px}
.chip{font-size:12px;font-weight:600;background:var(--wash);padding:2px 8px;border-radius:5px}.chip.positive{background:#d9eee3}.chip.negative{background:#fce9e3}
#detail{padding:19px 22px;min-width:0}.nav button{border:1px solid var(--rule);border-radius:6px;padding:3px 9px;margin-left:4px;font-size:13px}.nav button:disabled{opacity:.35;cursor:default}
.decision{margin-top:13px;background:#ecf5ef;padding:11px 13px;border-left:3px solid var(--jade);border-radius:2px 8px 8px 2px}
.decision p{margin-top:4px}.action{font-weight:600}.result{margin:9px 0 14px;font-size:13px}.result tr:last-child td{background:#f2f7f4;font-weight:600}
.result td:last-child,.result th:last-child{text-align:right}.rule{border-top:1px solid var(--rule);padding-top:13px;margin-top:13px}
.observations{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));background:#f5f7f3;border-radius:8px;margin-top:7px;padding:10px 12px;gap:10px 7px}
.observations small,.metric{display:block}.metric{font-size:16px;font-weight:600}
.breakdown{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px}
.block{padding:12px;background:#f7f8f4;border-radius:8px}.block .flex{gap:5px}.piece{font-size:13px;margin-top:10px}
.piece b{font-size:13px}.bar{display:block;position:relative;height:5px;margin-top:4px;background:#e5ebe5;border-radius:2px}
.bar:after{content:'';position:absolute;left:50%;top:-2px;height:9px;border-left:1px solid #a6b5ae}
.bar i{position:absolute;height:5px;background:var(--jade);border-radius:2px}.bar i.negative{background:#ce7662}
details{margin-top:12px;color:var(--muted);font-size:13px}summary{cursor:pointer;color:#31695b;font-weight:600}details p{margin:7px 0}details table{font-size:12px}
footer{padding:20px 0 32px;font-size:12px;color:var(--muted);overflow-wrap:anywhere}.empty{padding:20px}
@media(max-width:900px){.wrap{padding:0 13px}#overview,#detail{padding:13px}.grid{grid-template-columns:1fr}#list{display:flex;overflow-x:auto;gap:5px}#list button{min-width:235px}#list button+button{margin:0}.band{display:none}td,th{padding:7px}}
@media(max-width:560px){.breakdown{grid-template-columns:1fr}.observations{grid-template-columns:repeat(3,minmax(0,1fr))}header svg{right:-160px}h1{font-size:25px}h2{font-size:17px}.filter{gap:8px}label,select{font-size:12px}.tabs button{padding:4px 10px}.result td,.result th{padding:6px 5px}}
@media print{body{background:white}.filter,.nav,#list,.tabs{display:none}.grid{display:block}header,header .kicker,header p{background:white;color:var(--ink)}.box{box-shadow:none}.scroll{overflow:visible}header svg{display:none}}
</style></head><body>
<header><div class="wrap">
<svg aria-hidden="true" viewBox="0 0 350 350" fill="none" stroke="#e7c379">
<g transform="translate(175,175)"><circle r="135"/><circle r="114"/><circle r="94"/>
<path d="M0 -166 V166 M-166 0 H166 M-98 -98L98 98 M98 -98L-98 98"/>
<path d="M0 -135 L26 -26 L135 0 L26 26 L0 135 L-26 26 L-135 0 L-26 -26Z" fill="#f2c888" fill-opacity=".15"/>
<path d="M0 -135L0 0L26 -26Z M0 135L0 0L-26 26Z M135 0L0 0L26 26Z M-135 0L0 0L-26 -26Z" fill="#ece0a4"/></g></svg>
<p class="kicker" id="panel"></p>
<h1>局势观察对照</h1><p id="headline"></p></div></header>
<main class="wrap">
<section id="overview" class="box"><div class="flex"><h2>同图同席胜率</h2>
<div class="tabs"><button data-ref="base" aria-pressed="true">新策略对 V13.12</button><button data-ref="legacy" aria-pressed="false">新策略对旧选择器</button></div></div>
<div class="scroll"><table><thead><tr><th>对局</th><th>席位</th><th>V13.12</th><th>旧选择器</th><th>新选择器</th><th>新增 / 回退</th><th>胜率差</th><th>95% 置信区间 · 百分点</th></tr></thead><tbody id="overviewRows"></tbody></table></div>
<p id="caption"></p></section>
<div class="flex"><h2>逐局看选择</h2><span id="found" class="sub" aria-live="polite"></span></div>
<div class="filter">
<label>人数<select id="players"><option value="">全部</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select></label>
<label>规则<select id="mode"><option value="">全部</option><option>经营</option><option>战略</option></select></label>
<label>首个分歧<select id="family"><option value="">全部</option></select></label>
<label>相对<span id="refLabel"></span><select id="difference">
<option value="">全部结果</option><option value="flip">胜负改变</option><option value="gain">新增胜局</option>
<option value="loss">失去胜局</option><option value="changed">指令改变</option><option value="same">指令相同</option>
</select></label>
<button id="reset">清除筛选</button></div>
<div class="grid"><aside id="list" class="box" aria-label="对局列表"></aside><article id="detail" class="box" aria-live="polite"></article></div>
<footer id="foot"></footer>
</main>`

function browser(data){
  'use strict'
  const $=id=>document.getElementById(id)
  const {indices,stats:{all,byPlayers},rows,margins}=data
  const refs={base:'V13.12',legacy:'旧选择器',observed:'新选择器',shared:'共享策略'}
  const sizes=['','','双人','三方','四方']
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const fmt=(n,d=2)=>Number(n.toFixed(d)).toString()
  const signed=(n,d=2)=>(n>0?'+':'')+fmt(n,d)
  const tone=n=>n>0?'positive':n<0?'negative':''
  const tag=(n,d)=>'<b class="'+tone(n)+'">'+signed(n,d)+'</b>'
  const a=all.pairs.observedVsBase,b=all.pairs.observedVsLegacy
  $('panel').textContent='MISTVALE  /  雾河战记　·　开发批次 '+indices.join('、')+'　·　'+all.maps+' 张地图　'+all.games+' 个席位'
  const lead=a.net?'比 V13.12 '+(a.net>0?'多':'少')+'赢 '+Math.abs(a.net)+' 席':'与 V13.12 胜场相同'
  $('headline').textContent='新选择器赢下 '+all.arms.observed.wins+' 席，'+lead+'。与旧选择器相比，'+b.changed+' 席的指令改变，新增 '+b.gained+' 胜，回退 '+b.lost+' 胜。'
  $('foot').textContent='开发图对照，未用于正式验收。模型在 '+data.training+' 张训练图上拟合。地图号与席位号从 0 开始。模型指纹 '+data.key.slice(0,16)+' · 决策指纹 '+data.hash.slice(0,16)
  const filters=['players','mode','family','difference']
  for(const name of new Set(rows.map(t=>t.family)))$('family').add(new Option(name,name))
  const tabs=document.querySelectorAll('[data-ref]')
  let ref='base',subset=[],active=null
  const baseline=r=>r.results[ref]
  const changed=r=>baseline(r).hash!==r.results.observed.hash
  const shift=r=>Number(r.results.observed.win)-Number(baseline(r).win)
  const disagree=r=>r.results.legacy.hash!==r.results.observed.hash
  const flip=r=>r.results.legacy.win!==r.results.observed.win
  const key=r=>r.i+'-'+r.seat
  function overview(){
    const pair=ref==='base'?'observedVsBase':'observedVsLegacy'
    const sets=[all,byPlayers[2],byPlayers[3],byPlayers[4]]
    const limit=Math.max(1,...sets.flatMap(s=>s.pairs[pair].ci95PP??[]).map(Math.abs))*1.06
    $('refLabel').textContent=refs[ref]
    for(const t of tabs)t.setAttribute('aria-pressed',String(t.dataset.ref===ref))
    $('overviewRows').innerHTML=sets.map(({games,arms,pairs},i)=>{
      const p=pairs[pair],ci=p.ci95PP
      const rate=k=>arms[k].wins+' · '+(100*arms[k].winRate).toFixed(1)+'%'
      const cell=ci?' <span class="band"><i style="left:'+(50+50*ci[0]/limit)+'%;width:'+(50*(ci[1]-ci[0])/limit)+'%"></i><b style="left:'+(50+50*p.deltaPP/limit)+'%"></b></span>'+ci.map(x=>signed(x)).join(' 至 '):'样本不足'
      return '<tr><td>'+['合计','双人','三方','四方'][i]+'</td><td>'+games+'</td>'+
        ['base','legacy','observed'].map(k=>'<td>'+rate(k)+'</td>').join('')+
        '<td>'+p.gained+' / '+p.lost+'</td><td>'+tag(p.deltaPP)+'</td><td>'+cell+'</td></tr>'
    }).join('')
    const ci=all.pairs[pair].ci95PP
    const note=ci&&ci[0]<=0&&ci[1]>=0?'合计区间包含零，尚不能确认稳定差异。':''
    $('caption').textContent='各策略显示胜场和胜率。变化以 '+refs[ref]+' 为参照，单位为百分点。按人数分层，整张地图连同所有席位一起抽样 10,000 次。'+note+' 筛选只影响下方列表。'
  }
  function label(r){
    return shift(r)>0?'新增胜局':shift(r)<0?'失去胜局':changed(r)?'指令有变':'指令相同'
  }
  function refresh(){
    const difference=$('difference').value
    subset=rows.filter(r=>filters.slice(0,3).every(k=>!$(k).value||String(r[k])===$(k).value)&&
      (!difference||({flip:!!shift(r),gain:shift(r)>0,loss:shift(r)<0,changed:changed(r),same:!changed(r)})[difference]))
    subset.sort((a,b)=>Number(flip(b))-Number(flip(a))||Math.abs(shift(b))-Math.abs(shift(a))||
      Number(disagree(b))-Number(disagree(a))||Number(!!b.terms)-Number(!!a.terms)||a.i-b.i||a.seat-b.seat)
    $('found').textContent='显示 '+subset.length+' / '+rows.length+' 席　·　优先展示新旧胜负有变的对局'
    $('list').innerHTML=subset.map((r,j)=>'<button data-index="'+j+'"><span class="flex"><strong>图 '+r.i+' · 席 '+r.seat+'</strong>'+
      '<span class="chip '+tone(shift(r))+'">'+label(r)+'</span></span><small>'+sizes[r.players]+' · '+r.mode+' · '+
      (r.round?'第 '+r.round+' 回合 · ':'')+esc(r.family)+'</small></button>').join('')
    if(!subset.length){
      $('list').innerHTML='<p class="empty">没有匹配的对局</p>'
      $('detail').innerHTML='<p class="empty">请调整筛选条件，或清除筛选查看全部席位。</p>'
      return
    }
    const at=active?subset.findIndex(r=>key(r)===active):-1
    select(at<0?0:at)
  }
  function select(index){
    const r=subset[index]
    if(!r)return
    active=key(r)
    const list=$('list')
    list.querySelector('[aria-current]')?.removeAttribute('aria-current')
    const button=list.children[index]
    button.setAttribute('aria-current','true')
    const a=list.getBoundingClientRect(),b=button.getBoundingClientRect()
    if(b.top<a.top||b.bottom>a.bottom)list.scrollTop+=b.top-a.top-6
    if(b.left<a.left||b.right>a.right)list.scrollLeft+=b.left-a.left-6
    const rating=r.ratings.observed
    const result=k=>r.results[k].win?'胜':r.results[k].timeout?'超时':'负'
    const action=k=>!r.actions?'全程一致':k==='shared'||r.ratings[k]?.use?'共享方案':'原方案'
    const outcome=['base','shared','legacy','observed'].map(k=>{
      const v=r.results[k],score=r.ratings[k]?.score
      return '<tr><td>'+refs[k]+'</td><td>'+action(k)+'</td><td>'+(score==null?'—':signed(score,5))+
        '</td><td class="'+(v.win?'positive':v.timeout?'':'negative')+'">'+result(k)+'</td>'+
        '<td>'+v.rounds+'</td><td>'+v.losses+'</td><td>'+v.actions+'</td></tr>'
    }).join('')
    let html='<div class="flex"><h2>图 '+r.i+' · 席 '+r.seat+'　'+esc(r.race)+'</h2>'+
      '<div class="nav"><button id="prev" '+(index?'':'disabled')+'>上一席</button><button id="next" '+
      (index===subset.length-1?'disabled':'')+'>下一席</button></div></div>'+
      '<div class="sub">批次 '+r.group.slice(4)+' · '+sizes[r.players]+' · '+r.mode+' · '+r.fog+' · '+r.objective+'</div>'
    if(r.actions){
      const title='第 '+r.round+' 回合 · '+esc(r.family)+'　<span class="sub">此前已执行 '+r.offset+' 条指令</span>'
      const vote=rating.use?'高于':'未超过'
      html+='<div class="decision"><h3>'+title+'</h3><p>原方案　<span class="action">'+esc(r.actions[0])+
        '</span>　　共享方案　<span class="action">'+esc(r.actions[1])+'</span></p>'+
        '<p>新选择器得分 '+signed(rating.score,5)+'，'+vote+'阈值 '+margins.observed+'，采用<strong>'+action('observed')+
        '</strong>。旧选择器采用'+action('legacy')+'。</p></div>'
    }else html+='<div class="decision">两条路线全程没有分歧，选择器没有打分，所有版本沿用相同指令。</div>'
    html+='<div class="scroll"><table class="result"><thead><tr><th>策略</th><th>选择</th><th>得分</th><th>结果</th>'+
      '<th>终局回合</th><th>我方损失</th><th>全局指令</th></tr></thead><tbody>'+outcome+'</tbody></table></div>'+
      '<p class="sub">原方案为 V13.12，所有对手也使用 V13.12。首次分歧时选定一条完整路线，此后跟随该策略到终局。损失按我方阵亡单位数计算。</p>'
    if(r.terms)html+=explanation(r)
    $('detail').innerHTML=html
    $('prev').onclick=()=>select(index-1)
    $('next').onclick=()=>select(index+1)
  }
  function explanation(r){
    const {items,groups}=r.terms,n=r.near
    const numbers=[['我方单位',n.troops],['可见敌方',n.foes],['最近敌军',n.gap==null?'未观测':n.gap+' 格'],
      ['领主相邻前排',n.guard],['当前攻击机会',n.shots],['三格内友军均值',fmt(n.support)],
      ['金币',n.gold],['静态金收入',n.income],['可招兵种',n.recruits],['建筑升级选项',n.upgrades]]
    let html='<div class="rule"><h3>当时能看到什么</h3><div class="observations">'+numbers.map(([title,value])=>
      '<div><small>'+title+'</small><span class="metric">'+value+'</span></div>').join('')+'</div></div>'
    const terms=[...items.space,...items.budget]
    const max=Math.max(1e-10,...terms.map(t=>Math.abs(t.effect)))
    const raw=t=>t.key.endsWith('Left')&&t.value===-1?'不限':fmt(t.value,3)
    html+='<div class="rule"><h3>哪些因素影响了新选择器</h3><p>原有特征 '+tag(groups.original,5)+
      '　空间 '+tag(groups.space,5)+'　经济 '+tag(groups.budget,5)+'　合计 '+tag(r.terms.score,5)+'</p>'+
      '<p class="sub">正值倾向共享方案，负值倾向原方案。各组仅列影响最大的两项，组分包含全部特征。分数不等同于胜率，单项贡献不能证明胜负原因。</p><div class="breakdown">'
    for(const [k,title] of [['space','空间与火力'],['budget','经济与补给']]){
      html+='<div class="block"><strong>'+title+'</strong>'
      for(const t of items[k]){
        const width=Math.abs(t.effect)/max*50
        html+='<div class="piece"><div class="flex"><span>'+esc(t.name)+' · '+raw(t)+'</span>'+tag(t.effect,5)+
          '</div><span class="bar"><i class="'+tone(t.effect)+'" style="width:'+width+'%;left:'+(t.effect<0?50-width:50)+'%"></i></span></div>'
      }
      html+='</div>'
    }
    html+='</div><details><summary>查看系数与计算方式</summary><p>每项先用观测值减去训练均值，乘以缩放系数，限制在 −3 至 3，再乘权重。将各项相加，严格高于阈值才采用共享方案。旧选择器阈值 '+margins.legacy+'，新选择器阈值 '+margins.observed+'。</p>'+
      '<div class="scroll"><table><thead><tr><th>特征</th><th>观测</th><th>均值</th><th>缩放</th><th>权重</th><th>贡献</th></tr></thead><tbody>'+
      terms.map(t=>'<tr><td>'+esc(t.name)+'</td>'+['value','center','scale','weight','effect'].map(k=>'<td>'+fmt(t[k],6)+'</td>').join('')+'</tr>').join('')+
      '</tbody></table></div><p>行动余量 −1 表示不限。静态收入假定产权不变。火力是按当前位置、视线和射程估算的可用攻击强度。原有特征使用新模型重新拟合的系数，因此其小计可能与旧选择器得分不同。</p></details></div>'
    return html
  }
  for(const t of tabs)t.onclick=()=>{ref=t.dataset.ref;overview();active=null;refresh()}
  for(const id of filters)$(id).onchange=()=>{active=null;refresh()}
  $('reset').onclick=()=>{for(const id of filters)$(id).value='';active=null;refresh()}
  $('list').onclick=e=>{
    const b=e.target.closest('button[data-index]')
    if(b)select(Number(b.dataset.index))
  }
  overview()
  refresh()
}

export function render(data){
  const json=JSON.stringify(data).replaceAll('<','\\u003c')
  return shell+'<script>('+browser.toString()+')('+json+')</script></body></html>\n'
}
export function report({indices=[1,2],verify=false}={}){
  const {target,data}=dataset(indices)
  const path=join(target,'局势观察对照.html'),html=render(data)
  if(!verify&&!existsSync(path))writeFileSync(path,html,{flag:'wx'})
  assert.equal(digest(readFileSync(path,'utf8')),digest(html),'Offline report changed')
  return {path,indices,hash:digest(html),seats:data.rows.length}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{indices:{type:'string'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(report({indices:(v.indices??'1,2').split(',').map(Number),verify:v.verify})))
}
