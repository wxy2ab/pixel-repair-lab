// Training-only, retrospective. The report has no access to an arena or
// to the live controller. Every figure derives from the five sealed panels.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {M} from './mistvale-v13-auto-search.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {panel,columns} from './mistvale-evolution-mandate-data.mjs'

const assets=['gold','wood','stone','metal','gem','crystal']
const revision=version([import.meta.url,'mistvale-evolution-mandate-data.mjs','mistvale-evolution-mandate.mjs'])
const id=a=>a.hero??a.type
const count=(xs,f)=>xs.filter(f).length
function nameBook(){
  const hero=M.heroOffers({side:0,round:1,config:{},seed:0,units:[],eco:{sites:[]},gold:[100]})
  const names=new Map(hero.map(t=>[t.id,{hero:true,name:t.name.zh}]))
  return k=>{
    if(names.has(k))return names.get(k)
    assert.ok(M.unitTypes.includes(k),'Unknown unit '+k)
    const name=M.baseRank({type:k,side:0,branch:0}).name.zh
    return {hero:false,name}
  }
}

function purchase(t,bid,lookup){
  assert.equal(t.round,bid.x[1])
  assert.equal(t.offset,bid.offset)
  const plans=[t.before,t.after]
  assert.deepEqual(new Set(plans.map(p=>p.action.kind)),new Set(['hireHero','recruit']))
  const branches=plans.map((p,j)=>{
    const {counts,later}=t.short[j]
    assert.deepEqual(later[0],[t.round,id(p.action)])
    assert.equal(lookup(id(p.action)).hero,p.action.kind==='hireHero')
    assert.equal(counts[0]+counts[1],later.length)
    assert.equal(counts[1],count(later,([,k])=>lookup(k).hero))
    for(const [r] of later)assert.ok(r>=t.round&&r<t.round+3)
    assert.deepEqual(p.funds,bid.x.slice(51+j*9,60+j*9))
    const cost=assets.map(k=>p.cost[k]??0)
    const rest=[p.funds[2],...p.funds.slice(4)]
    assert.equal(rest.length,assets.length)
    assert.ok([...cost,...rest].every(v=>Number.isFinite(v)&&v>=0))
    const supply=assets.every((k,i)=>rest[i]>=(M.economy.recipes.tailwind.cost[k]??0))
    assert.equal(+supply,p.funds[3])
    return {unit:id(p.action),type:p.type,cost,rest,value:p.funds[0],supply,counts,later}
  })
  const stock=branches.map(b=>b.rest.map((v,i)=>v+b.cost[i]))
  assert.deepEqual(stock[0],stock[1])
  assert.equal(stock[0][0],bid.x[8])
  return {round:t.round,offset:t.offset,stock:stock[0],branches}
}
export function collect(){
  const rows=[],sources=[],maps=new Set(),names={},get=nameBook()
  function lookup(k){
    assert.match(k,/^[a-zA-Z0-9_-]+$/)
    return names[k]??=get(k)
  }
  for(const index of [0,1,2,3,4]){
    const {rows:raw,summary}=panel(index)
    assert.deepEqual(summary.columns,columns)
    assert.equal(raw.length,108)
    assert.equal(summary.hash,digest(raw))
    const byMap=Map.groupBy(raw,r=>r.i)
    assert.equal(byMap.size,36)
    for(const [i,seats] of byMap){
      const {players,key}=seats[0]
      assert.ok(Math.floor(i/36)===index&&[2,3,4].includes(players)&&!maps.has(key))
      assert.ok(seats.every(t=>t.players===players&&t.key===key))
      assert.deepEqual(seats.map(t=>t.seat).sort(),Array.from({length:players},(_,j)=>j))
      maps.add(key)
    }
    const subset=raw.map((r,j)=>{
      const {key,i,seat,players,games,later,events}=r
      assert.equal(r.j,j)
      const entry=events.find(e=>e.arms.includes(1))
      const bid=events.find(e=>e.arms.includes(4))
      assert.equal(!!r.trade,!!bid)
      const available=[true,!!entry,later!==null,events.some(e=>e.arms.includes(3)),!!bid]
      assert.equal(games.length,5)
      for(const [k,g] of games.entries()){
        assert.match(g.hash,/^[a-f0-9]{64}$/)
        assert.equal(g.win,g.winner===seat)
        if(!available[k])assert.deepEqual(g,games[0])
      }
      const trade=bid?purchase(r.trade,bid,lookup):null
      if(trade)for(const p of trade.branches)lookup(p.type)
      const gain=!games[0].win&&games[4].win,loss=games[0].win&&!games[4].win
      const only=gain&&games.slice(0,4).every(t=>!t.win)
      const against=loss&&games.slice(0,4).every(t=>t.win)
      const different=trade&&digest(trade.branches[0].counts)!==digest(trade.branches[1].counts)
      return {index,key,i,seat:seat+1,players,j,games,trade,available,now:entry?.x[0],later,
        gain,loss,only,against,different}
    })
    assert.deepEqual(summary.wins,columns.map((_,k)=>count(subset,r=>r.games[k].win)))
    for(const [k,f] of Object.entries({gained:r=>r.gain,lost:r=>r.loss,added:r=>r.only,
      usable:r=>r.trade,compositionChanged:r=>r.different}))assert.equal(summary[k],count(subset,f))
    sources.push({index,plan:summary.plan,hash:summary.hash})
    rows.push(...subset)
  }
  const plan={revision,sources,columns,names:digest(names)}
  return {plan,rows,names}
}

function viewer({rows,names,plan}){
  const $=k=>document.getElementById(k),num=(xs,f)=>xs.filter(f).length
  const labels=['保持共享','立即接管','延后接管','切回原 AI','跨类换购']
  const outcome=g=>g.win?'胜':g.timeout?'超时':'负'
  const badge=g=>'<span class="badge '+(g.win?'good':g.timeout?'tie':'bad')+'">'+outcome(g)+'</span>'
  const fmt=n=>n.toLocaleString('zh-CN')
  const label=r=>'图 '+r.i+' · 第 '+r.seat+' 席'
  const describe=r=>r.only?'唯独换购赢':r.against?'唯独换购未赢':r.gain?'换购翻胜':r.loss?'换购失胜':
    !r.trade?'没有换购机会':r.games[4].win?'两边都赢':'两边都未赢'
  const grouped=r=>r.trade?(names[r.trade.branches[0].unit].hero?'army':'hero'):'none'
  const tags={
    all:['全部席位',()=>true],available:['可换购',r=>r.trade],only:['唯独换购赢',r=>r.only],against:['唯独换购未赢',r=>r.against],
    gain:['换购翻胜',r=>r.gain],loss:['换购失胜',r=>r.loss],none:['无换购机会',r=>!r.trade],
    still:['五路都沿用共享',r=>!r.available.slice(1).some(Boolean)],
    equal:['三回合数量未变',r=>r.trade&&!r.different]
  }
  const totals=Object.fromEntries(Object.entries(tags).map(([k,[,f]])=>[k,num(rows,f)]))
  $('metrics').innerHTML=[['可换购',totals.available,'available'],['换购翻胜',totals.gain,'gain'],
    ['换购失胜',totals.loss,'loss'],['唯独换购赢',totals.only,'only'],['唯独换购未赢',totals.against,'against']]
    .map(([s,n,k])=>'<button data-k="'+k+'"><b>'+n+'</b><span>'+s+'</span></button>').join('')
  $('filter').innerHTML=Object.entries(tags).map(([k,[s]])=>'<option value="'+k+'">'+s+' · '+totals[k]+'</option>').join('')
  $('sources').innerHTML=plan.sources.map(t=>'<p>search-'+t.index+' <code>'+t.hash+'</code></p>').join('')
  const resources=['金币','木材','石材','金属','宝石','水晶']
  const unit=k=>(names[k].hero?'雇佣 ':'招募 ')+names[k].name
  const line=p=>unit(p.unit)+(names[p.unit].hero?' · '+names[p.type].name:'')
  const expense=p=>p.cost.map((v,i)=>v?resources[i]+' '+v:'').filter(Boolean).join('　')
  const counts=p=>'招募 '+p.counts[0]+'　雇佣 '+p.counts[1]
  function chips(p,r,end){
    if(r>end)return '<span class="quiet">已终局</span>'
    const seq=[]
    for(const [n,k] of p.later)if(n===r){
      if(seq.at(-1)?.k===k)seq.at(-1).num++
      else seq.push({k,num:1})
    }
    return seq.map(({k,num})=>'<span class="chip '+(names[k].hero?'hero':'')+'" title="'+k+'">'+
      (names[k].hero?'雇 ':'招 ')+names[k].name+(num>1?' ×'+num:'')+'</span>').join('')||'<span class="quiet">无记录</span>'
  }
  function opportunity(r,k){
    if(!r.available[k])return k===2&&r.available[1]?'没有下一次机会，沿用共享':'没有机会，沿用共享'
    return ['原购买与原计划','第 '+r.now+' 回合介入','第 '+r.later+' 回合介入',
      '首次菜单分歧时切换','第 '+r.trade?.round+' 回合改买'][k]
  }
  const title=(n,s,aside='')=>'<div class="sub"><h3><i>'+n+'</i>'+s+'</h3><small>'+aside+'</small></div>'
  function trade(r){
    if(!r.trade)return '<div class="no"><b>这席没有可替代的购买</b><p>第 3 至 16 回合内没有记录到符合条件的跨类换购。换购列沿用共享方案的完整结果。档案没有提供这一席的换购报价或后续三回合清单。</p></div>'
    const {round,offset,branches:[a,b],stock}=r.trade
    const card=(p,i)=>'<section class="offer"><small>'+(i?'换购方案':'共享方案')+'</small><h4>'+line(p)+'</h4><p>'+
      expense(p)+'</p><div>按卖价折合 '+p.value+' 金币　<span class="'+(p.supply?'pos':'quiet')+'">风行香材料'+
      (p.supply?'够':'不足')+'</span></div></section>'
    const cells=xs=>xs.map(t=>'<td>'+t+'</td>').join('')
    const budget=(s,xs)=>'<tr><th>'+s+'</th>'+cells(xs)+'</tr>'
    const d=b.rest.map((v,i)=>v-a.rest[i]).map(v=>'<span class="'+(v>0?'pos':v<0?'neg':'quiet')+'">'+(v>0?'+':'')+v+'</span>')
    const purchases=[a,b].map((p,i)=>'<tr><th>'+(i?'换购':'共享')+'</th>'+
      cells([0,1,2].map(j=>chips(p,round+j,r.games[i?4:0].rounds)))+'<td>'+counts(p)+'</td></tr>').join('')
    return title('02','同一笔军费的两种用法','第 '+round+' 回合 · 第 '+(offset+1)+' 条全局指令')+
      '<div class="offers">'+card(a,0)+card(b,1)+'</div><div class="scroll"><table class="money"><thead><tr><th>资源</th>'+
      resources.map(k=>'<th>'+k+'</th>').join('')+'</tr></thead><tbody>'+budget('购买前',stock)+budget('共享购后',a.rest)+
      budget('换购购后',b.rest)+budget('换购多留',d)+'</tbody></table></div>'+
      '<p class="note">余额按同一库存减去报价计算。差额为换购减共享。折价仅供比较，未实际出售材料。风行香只检查木材 4、宝石 2、水晶 3，未检查建筑或行动余量。</p>'+
      title('03','三回合内实际招募与雇佣',r.different?'数量组合发生变化':'数量组合相同')+
      '<div class="scroll"><table class="turns"><thead><tr><th>路线</th>'+[0,1,2].map(j=>'<th>第 '+(round+j)+' 回合</th>').join('')+
      '<th>合计</th></tr></thead><tbody>'+purchases+'</tbody></table></div>'+
      '<p class="note">从这笔指令算起，含当回合余下部分和之后两回合。只统计该席命令，连续相同购买合并显示。回合早于终局但没有购买指令时标为无记录。</p>'
  }
  let matches=[],current=rows.find(r=>r.only),pointer=0
  function show(n){
    pointer=n
    current=matches[n]
    $('position').textContent=current?(n+1)+' / '+matches.length:'0 / 0'
    $('prev').disabled=!current||!n
    $('next').disabled=!current||n===matches.length-1
    document.querySelectorAll('#list .chosen').forEach(b=>b.classList.remove('chosen'))
    const item=$('list').children[n]
    if(item){
      item.classList.add('chosen')
      if(item.offsetTop<$('list').scrollTop||item.offsetTop+item.clientHeight>$('list').scrollTop+$('list').clientHeight)
        $('list').scrollTop=Math.max(0,item.offsetTop-65)
    }
    const r=current
    $('title').textContent=r?label(r):'没有匹配的席位'
    $('batch').textContent=r?'训练批次 '+r.index+'　/　'+r.players+' 方对局':'请更换筛选条件'
    if(!r){$('story').innerHTML='';return}
    const results=r.games.map((g,k)=>'<tr '+(k===4?'class="accent"':'')+'><th>'+labels[k]+
      '</th><td>'+badge(g)+'</td><td>'+g.rounds+'</td><td>'+g.losses+'</td><td>'+fmt(g.actions)+
      '</td><td class="left">'+opportunity(r,k)+'</td></tr>').join('')
    const proof=r.games.map((g,k)=>'<p>'+labels[k]+'　<code>'+g.hash+'</code></p>').join('')
    $('story').innerHTML=title('01','五种策略走到终局',describe(r))+
      '<div class="scroll"><table class="results"><thead><tr><th>方案</th><th>结果</th><th>回合</th><th>我方阵亡</th><th>全局指令</th><th class="left">介入时机</th></tr></thead><tbody>'+results+
      '</tbody></table></div>'+trade(r)+'<details><summary>本席的档案来源与指令摘要</summary><p>search-'+r.index+' · 行下标 '+r.j+
      ' · 图 '+r.i+' · 第 '+r.seat+' 席</p><p>地形　<code>'+r.key+'</code></p>'+proof+'</details>'
  }
  function refresh(){
    const query=$('query').value.trim().toLowerCase(),q=/^(\d+)(?:[\/\-](\d+))?$/.exec(query)
    const find=r=>!query||(q?r.i===+q[1]&&(!q[2]||r.seat===+q[2]):r.trade?.branches.some(b=>
      [b.unit,b.type,...b.later.map(a=>a[1])].some(k=>k.includes(query)||names[k].name.includes(query))))
    matches=rows.filter(r=>tags[$('filter').value][1](r)&&(!$('players').value||r.players===+$('players').value)&&
      (!$('index').value||r.index===+$('index').value)&&(!$('kind').value||grouped(r)===$('kind').value)&&find(r))
    $('count').textContent=matches.length+' 席 · '+new Set(matches.map(t=>t.i)).size+' 张图'
    $('list').innerHTML=matches.map((r,j)=>'<button data-j="'+j+'"><span>'+label(r)+'</span><span class="strip">'+
      r.games.map(g=>'<i class="'+(g.win?'yes':g.timeout?'clock':'')+'">'+(g.win?'胜':g.timeout?'时':'负')+'</i>').join('')+
      '</span></button>').join('')
    $('ratios').innerHTML=labels.map((n,k)=>{
      const wins=num(matches,r=>r.games[k].win)
      return '<div><small>'+n+'</small><b>'+wins+' <em>胜</em></b><span><i style="width:'+(100*wins/(matches.length||1))+'%"></i></span></div>'
    }).join('')
    show(Math.max(0,matches.indexOf(current)))
  }
  function reset(key){
    for(const k of ['query','players','index','kind'])$(k).value=''
    $('filter').value=key
    if(key==='all')current=rows.find(r=>r.only)
    refresh()
  }
  $('metrics').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(k)reset(k)}
  $('reset').onclick=()=>reset('all')
  $('query').oninput=refresh
  for(const k of ['filter','players','index','kind'])$(k).onchange=refresh
  $('prev').onclick=()=>show(pointer-1)
  $('next').onclick=()=>show(pointer+1)
  $('list').onclick=e=>{const t=e.target.closest('button');if(t)show(+t.dataset.j)}
  document.addEventListener('keydown',e=>{
    if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return
    if(e.key==='ArrowLeft')$('prev').click()
    if(e.key==='ArrowRight')$('next').click()
  })
  refresh()
}

export function render(data){
  const script='('+viewer.toString().replaceAll('\r\n','\n')+')('+JSON.stringify(data).replaceAll('<','\\u003c')+')'
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>雾河 · 一笔军费，五种结局</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f2f2eb;color:#203f39;font:14px/1.5 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
button,select,input{font:inherit;color:inherit;cursor:pointer;border:1px solid #d7ded8;background:white;border-radius:8px;padding:6px 10px;min-width:0}
button:hover:not(:disabled),select:hover{border-color:#148273;background:#eff9f4}button:disabled{opacity:.42;cursor:default}
button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #d4a240;outline-offset:1px}
h1,h2,h3,h4,p{margin:0}header{background:linear-gradient(105deg,#0e3632,#18574e);color:#fffced}
.box{max-width:1260px;padding:20px;margin:auto}.top,.split,.sub,nav,#list button{display:flex;align-items:center;justify-content:space-between;gap:10px}
header .top{gap:30px}header p{color:#cce2db;font-size:13px}header small{color:#f2ce82;letter-spacing:.13em}h1{font-size:29px;letter-spacing:.06em;margin:3px 0 5px}
#metrics,#ratios{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
#metrics{flex:1;max-width:630px}#metrics button{padding:10px 2px;color:#eef7f2;background:#ffffff09;border:1px solid #ffffff40}
#metrics button:hover{background:#ffffff20;border-color:#f2ce82}#metrics b{font-size:27px;display:block;color:#f4d58e}#metrics span{font-size:13px}
main{display:grid;grid-template-columns:306px minmax(0,1fr);gap:18px;align-items:start}
aside,article,footer{border:1px solid #dce2da;border-radius:14px;background:#fff;box-shadow:0 4px 20px #1e403b07;padding:20px}
aside{position:sticky;top:12px;padding:14px}article{min-width:0}aside .split{margin-bottom:10px}aside b{font-size:16px}#reset{border:none;color:#156f62;font-size:13px;padding:4px 6px}
.filters{display:grid;grid-template-columns:1fr 1fr;gap:7px}.wide{grid-column:span 2}.filters input{cursor:text}
.guide{margin:15px 4px 5px;color:#546b65;font-size:12px;display:flex;justify-content:space-between}
#list{height:clamp(178px,calc(100vh - 336px),800px);overflow:auto;position:relative;border-top:1px solid #e6ece8}
#list button{padding:8px 6px;width:100%;font-size:13px;border:1px solid transparent;border-bottom-color:#edf0ef;border-radius:5px}
#list button.chosen{background:#e2f2ec;border-color:#4f9989;color:#044d41;font-weight:650}
.strip{display:flex;gap:2px}.strip i{width:19px;text-align:center;font-size:11px;color:#9f4934;background:#faede8;border-radius:4px;font-style:normal;line-height:20px}
.strip i.yes,.good{color:#126b57;background:#dcf3e7}.strip .clock,.tie{color:#8e6005;background:#f9edc9}
h2{font-size:23px}nav{font-size:13px}nav button{padding:6px 9px}
small,.quiet,.note,details,.minor{font-size:12px;color:#60746c}.minor{margin:12px 0 5px}#ratios{gap:0;border-radius:9px;background:#f3f6f1}
#ratios div{padding:10px 15px;border-left:1px solid #e1e7df}#ratios div:first-child{border:none}
#ratios b{display:block;font-size:20px}#ratios em{font-size:12px;font-weight:400;font-style:normal}#ratios span,#ratios i{display:block;height:4px;background:#dde6df;border-radius:10px}
#ratios i{background:#448c7f}#ratios div:last-child i{background:#c28c33}
.sub{margin:21px 0 9px;flex-wrap:wrap;gap:3px}.sub i{color:#9c782a;font:600 14px monospace;letter-spacing:.08em;margin-right:9px}
.sub small{color:#116e5a;font-size:13px}h3{font-size:17px}.scroll{overflow:auto;border:1px solid #dee7e2;border-radius:9px}
table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:center;font-size:13px}thead{background:#f2f6f3;color:#597269}
th,td{padding:7px 10px}tr+tr{border-top:1px solid #edf0ef}.left,tbody th{text-align:left}thead th:first-child{text-align:left}
.accent{background:#edf8f3}.badge{display:inline-block;border-radius:7px;font-weight:600;min-width:42px;padding:1px 4px}.bad{background:#f9eae4;color:#a14d33}
.offers{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:9px}
.offer{background:#f5f5f0;border-radius:10px;padding:12px 15px;border-left:4px solid #b6ad94}.offer:last-child{background:#edf7f3;border-color:#31836f}
.offer h4{font-size:17px;margin:3px 0}.offer p{font-size:13px}.offer div{font-size:12px;color:#697b72;margin-top:3px}.pos{color:#00795c}.neg{color:#b0462a}
.money tr:last-child{background:#f8faf7}.note{margin-top:7px;line-height:1.65}.turns td:nth-child(-n+4){white-space:normal;text-align:left;min-width:120px}
.chip{display:inline-block;margin:2px;padding:2px 6px;border-radius:4px;background:#ebf1f0;white-space:nowrap;font-size:12px}.chip.hero{background:#fcf0d6;color:#825504}
.no{margin:20px 0;padding:20px;border-radius:10px;background:#f8f5ec}.no p{margin-top:6px}
details{margin-top:18px;line-height:1.85}details p{margin:5px 0}summary{cursor:pointer;font-size:14px;color:#255f51}code{overflow-wrap:anywhere}
footer{grid-column:1/-1}footer details{margin:0;font-size:13px}
@media(max-width:1000px){header .top{display:block}#metrics{margin-top:12px;max-width:none}main{grid-template-columns:277px minmax(0,1fr);gap:10px}.box,article{padding:12px}#ratios div{padding:9px 6px}}
@media(max-width:800px){main{display:block}aside{position:static;margin-bottom:12px}#list{height:135px}footer{margin-top:12px}.offers{gap:6px}.offer{padding:9px}#metrics span{font-size:11px}#metrics b{font-size:21px}#metrics{gap:4px}#metrics button{padding:6px 1px}h1{font-size:24px}h2{font-size:18px}nav{gap:5px;font-size:12px}nav button{padding:5px}#ratios b{font-size:16px}#ratios div{padding:8px 3px}#ratios small{font-size:11px}.offer h4{font-size:14px}.box{padding:9px}.split{flex-wrap:wrap}}
</style></head><body>
<header><div class="box top"><div><small>雾河　/　训练集事后对照</small><h1>一笔军费，五种结局</h1>
<p>180 张图 · 540 席。翻胜和失胜均与保持共享比较。点数字查看对应席位。</p></div><div id="metrics"></div></div></header>
<main class="box">
<aside><div class="split"><b>查找对局</b><button id="reset">重置条件</button></div>
<div class="filters">
<input class="wide" id="query" type="search" aria-label="搜索" placeholder="图号、图/席、英雄或兵种">
<select class="wide" id="filter" aria-label="结果"></select>
<select id="players" aria-label="人数"><option value="">全部人数</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select>
<select id="index" aria-label="批次"><option value="">全部批次</option><option value="0">批次 0</option><option value="1">批次 1</option><option value="2">批次 2</option><option value="3">批次 3</option><option value="4">批次 4</option></select>
<select class="wide" id="kind" aria-label="购买方向"><option value="">全部购买方向</option><option value="hero">招募士兵 → 雇佣英雄</option><option value="army">雇佣英雄 → 招募士兵</option><option value="none">没有换购机会</option></select>
</div><div class="guide"><span id="count"></span><span>保　即　延　原　换</span></div>
<div id="list" aria-label="匹配的对局"></div><p class="note">图号从 0 开始，席位从 1 开始。胜负列依次对应右侧五种方案，时表示超时。</p></aside>
<article><div class="split"><div><small id="batch"></small><h2 id="title"></h2></div>
<nav><button id="prev">← 上一席</button><span id="position"></span><button id="next">下一席 →</button></nav></div>
<p class="minor">当前筛选范围内，各方案的胜场</p><div id="ratios"></div><div id="story"></div></article>
<footer><details><summary>如何读这份对照 · 统计口径和来源</summary>
<p>同一张训练图轮换全部席位。每席五列对比共享策略、立即或延后接管战术、使用原 AI、首次符合条件时跨类换购。没有对应机会时列出共享方案原结果，相同指令摘要只代表一条轨迹。</p>
<p>“唯独换购赢”要求其余四列全部未赢。“唯独换购未赢”要求其余四列全部赢。所有筛选均为赛后观察。图内多席有关联，不能把这些席位当作互相独立的样本，也不能用事后挑出的最优方案估计上线胜率。</p>
<p>三回合购买清单只涵盖共享与换购两列。两条路线在更换指令后继续独立运行，后续购买、战术和对手选择均可能不同。单席翻胜或失胜无法单独归因于某项资源变化。</p>
<p>归档来自五批训练任务的已封存数据。下列为各批完整行数组的 SHA-256 摘要。</p><div id="sources"></div>
</details></footer></main><script>@SCRIPT@</script></body></html>
`.replace('@SCRIPT@',()=>script)
}

export function report({verify=false}={}){
  const data=collect(),{rows,plan}=data,html=render(data)
  const folder=join(root,'training/mistvale/evolution/mandate-report',digest(plan))
  const file=join(folder,'五种结局与换购.html')
  const stats={maps:new Set(rows.map(r=>r.key)).size,seats:rows.length,
    wins:Object.fromEntries(columns.map((name,k)=>[name,count(rows,r=>r.games[k].win)])),
    ...Object.fromEntries(['trade','different','gain','loss','only','against'].map(k=>[k,count(rows,r=>r[k])])),
    noChange:count(rows,r=>!r.available.slice(1).some(Boolean))}
  if(!verify&&!existsSync(file)){
    mkdirSync(folder,{recursive:true})
    writeFileSync(file,html,{flag:'wx'})
  }
  assert.equal(digest(readFileSync(file,'utf8')),digest(html))
  write(folder,'summary',{plan,stats,rows:digest(rows),html:digest(html)},verify)
  return {file,stats}
}

async function checkBrowser(file){
  const {chromium}=await import('@playwright/test')
  let browser
  for(const channel of [process.env.PLAYWRIGHT_CHANNEL,'chrome','msedge']){
    try{browser=await chromium.launch({channel});break}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  assert.ok(browser,'No local Chromium, Chrome or Edge')
  try{
    const errors=[],page=await browser.newPage({offline:true,viewport:{width:1366,height:880}})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',request=>{if(!request.url().startsWith('file:'))errors.push(request.url())})
    await page.goto(pathToFileURL(file).href)
    const size=()=>page.locator('#list button').count()
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await size(),540)
    assert.equal(await page.locator('#story .results tbody tr').count(),5)
    assert.equal(await page.locator('.money tbody tr').count(),4)
    assert.equal(await page.locator('.turns tbody tr').count(),2)
    assert.equal(await page.textContent('#title'),'图 1 · 第 3 席')
    const stock=await page.locator('.money tbody tr td:first-of-type').allTextContents()
    assert.deepEqual(stock,['189','174','173','-1'])
    assert.deepEqual(await page.locator('.turns tbody td:last-child').allTextContents(),['招募 10　雇佣 0','招募 9　雇佣 1'])
    for(const [k,n] of Object.entries({only:29,against:14,gain:76,loss:63,available:449})){
      await page.click('#metrics [data-k="'+k+'"]')
      assert.equal(await size(),n)
    }
    for(const [k,n] of Object.entries({still:70,none:91,equal:20})){
      await page.selectOption('#filter',k)
      assert.equal(await size(),n)
    }
    await page.click('#reset')
    for(const [k,n] of Object.entries({hero:114,army:335})){
      await page.selectOption('#kind',k)
      assert.equal(await size(),n)
    }
    await page.click('#reset')
    await page.fill('#query','3/1')
    assert.equal(await size(),1)
    assert.equal(await page.textContent('#title'),'图 3 · 第 1 席')
    assert.equal(await page.locator('.no').count(),1)
    await page.click('#reset')
    await page.click('#next')
    await page.click('#prev')
    assert.equal(await page.textContent('#title'),'图 1 · 第 3 席')
    await page.setViewportSize({width:390,height:844})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    return browser.version()
  }finally{await browser.close()}
}

if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'},browser:{type:'boolean'}}})
  const result=report(values)
  if(values.browser)result.chromium=await checkBrowser(result.file)
  console.log(JSON.stringify(result))
}
