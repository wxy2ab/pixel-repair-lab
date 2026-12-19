import {join} from 'node:path'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {home} from './mistvale-evolution-harbor-games.mjs'

function observe(db,labels){
  const el=id=>document.getElementById(id)
  const text=(id,value)=>el(id).textContent=value
  const arms={forward:'第五轮出击',surge:'第六轮出击',rampart:'城堡布防',forest:'林地布防',salvo:'留资一轮',muster:'留资两轮'}
  const codes={...arms,base:'原局',back:'补防后回城',draft:'换购单位',save:'预留原价',supply:'改买补给',focus6:'第 6 轮集火',focus7:'第 7 轮集火',
    'revisit-keep':'守城双盾','revisit-grove':'林地侧护','revisit-patrol':'远程外哨',
    'limited-direct':'中线突击','limited-inward':'前压突击','limited-outward':'拉远突击',
    'hold-line':'出击留前排','hold-pair':'出击留前排与治疗',
    split6:'第 6 轮分路',split7:'第 7 轮分路',shield:'出手后补防',wait:'暂停攻势',toll:'回合末补防',left:'提前换位 A',right:'提前换位 B'}
  const actions={move:'移动',end:'交回合',recruit:'招募',hireHero:'雇佣',buy:'买入',sell:'卖出',capital:'升级主城',
    levelHero:'英雄升级',craft:'制作',train:'训练',order:'军令',use:'使用',build:'建造',project:'工程',heritage:'传承',
    upgrade:'升级',bond:'绑定',promote:'晋升',attack:'攻击',skill:'施技'}
  function name(t){
    if(codes[t.name])return codes[t.name]
    const variant=t.name.match(/^(evade|counter)-(left|right|back|fort|wood|line)(\d+)$/)
    if(variant){
      const title={left:'左移',right:'右移',back:'后撤',fort:'守城后反攻',wood:'入林后反攻',line:'列阵后反攻'}
      return '第 '+variant[3]+' 轮'+title[variant[2]]
    }
    if(t.name.startsWith('harbor-hard-next-'))return '限次反攻 '+t.name.split('-').at(-1)
    if(t.name.startsWith('harbor-hard-'))return '限次布阵 '+t.name.split('-').at(-1)
    const role={focus:'集火',split:'分路',route:'换位',save:'留资',assault:'突击',defense:'防守'}
    return (t.harbor?'再搜 ':'补搜 ')+t.name.split('-').at(-1)+' · '+(role[t.strategy?.kind]??'调整')
  }
  function duel(q){
    if(!q)return '这一分支未单独标注主将交锋。'
    const out=q.out,hit=q.in
    const a=out?'第 '+out.round+' 轮首次普攻敌将，当轮'+(out.killed?'击杀':'未杀')+'，共攻击 '+out.hits+' 次。':'未普攻敌将。'
    const b=hit?'第 '+hit.round+' 轮主将首次遭普攻，对手此前补移动 '+hit.refills+' 次，主将当轮'+(hit.killed?'阵亡':'生还')+'。':'主将未遭普攻。'
    return a+b
  }
  function desc(a){
    const k=a.op||a.kind,x=a.type||a.hero||a.order||a.item||a.resource||a.skill
    return (a.id==null?'':'#'+a.id+' ')+(actions[k]||k)+(labels[x]||x||'')+
      (a.x==null?'':' ('+a.x+', '+a.y+')')+(a.target==null?'':' → #'+a.target)
  }
  const sum=(t,k)=>Object.values(t.group[k]||{}).reduce((a,b)=>a+b,0)
  const find=t=>t.cards.find(q=>q.name===el('arm').value)??t.cards.find(q=>q.harbor&&q.win!==t.original.win)??t.cards.find(c=>c.win!==t.original.win)??t.cards.find(c=>c.first)??t.original
  const rowsFor=(list,arm)=>list.filter(t=>t.cards.some(q=>q.name===arm))
  function summary(list){
    const body=el('matrix')
    body.replaceChildren()
    for(const [arm,title] of Object.entries(arms)){
      const g=rowsFor(list,arm),pairs=g.map(t=>[t.original,t.cards.find(c=>c.name===arm)])
      const tr=body.insertRow(),count=f=>pairs.filter(([a,b])=>f(a,b)).length
      const win=count((a,b)=>b.win),base=count(a=>a.win)
      const values=[title,g.length,base,win,count((a,b)=>!a.win&&b.win),count((a,b)=>a.win&&!b.win),win-base,
        count((a,b)=>b.contact.out?.killed)+' / '+count((a,b)=>!!b.contact.out)]
      for(const [i,x] of values.entries()){
        const cell=tr.insertCell()
        cell.textContent=i===6&&x>0?'+'+x:x
        if(i===6)cell.className=x>0?'good':x<0?'bad':''
      }
      tr.onclick=()=>{el('arm').value=arm;filter(false)}
      if(arm===el('arm').value)tr.setAttribute('aria-current','true')
    }
  }
  let rows,at=0
  function detail(t,q){
    const a=t.original,change=q.first
    text('versus',name(q)+'  /  '+(q.win?'胜利':q.timeout?'超时':'未胜'))
    text('timing',q.name==='base'?'基准对局':((q.name==='toll'?'实际从第 ':'计划从第 ')+q.planned+' 轮开始'+(change?'，第 '+change.round+' 轮第 '+(change.offset+1)+' 条全局指令首次改变':'，整局指令相同')))
    text('old',change?desc(change.before):'—')
    text('new',change?desc(change.after):'—')
    text('contact0',duel(t.contact))
    text('contact1',duel(q===a?t.contact:q.contact))
    if(q.control)text('contact1','第 '+q.launch+' 轮出击。与守城双盾相比，'+
      (q.departure===null?'整局指令相同。':'从第 '+(q.departure+1)+' 条全局指令开始不同。'))
    text('sign','指令摘要  '+q.hash.slice(0,16))
    text('return',q.home?'第 '+q.home.round+' 轮尝试回城。与单独补防相比，从该轮起五轮内招募和雇佣合计由 '+
      q.home.buys[0]+' 次变为 '+q.home.buys[1]+' 次。'+(q.home.first?'首次不同在第 '+q.home.first.round+
      ' 轮，'+desc(q.home.first.before)+' 改为 '+desc(q.home.first.after)+'。':'两份指令相同。'):'')
    const report=el('details')
    report.replaceChildren()
    for(const k of new Set([...Object.keys(a.group),...Object.keys(q.group)])){
      const tr=report.insertRow()
      tr.insertCell().textContent=actions[k]||k
      for(const arm of [a,q]){
        const pairs=Object.entries(arm.group[k]||{})
        tr.insertCell().textContent=pairs.map(([x,n])=>(labels[x]||x)+' × '+n).join('、')||'—'
      }
    }
    text('picked',name(q))
  }
  function render(){
    const t=rows[at],valid=!!t
    el('body').hidden=!valid
    text('count',valid?(at+1)+' / '+rows.length:'没有匹配的席位')
    el('prev').disabled=at<1
    el('next').disabled=at+1>=rows.length
    if(!valid)return
    text('title','地图 '+t.i+'  ·  '+t.seat+' 号席')
    text('meta',[t.players+' 方',t.fog?'有雾':'无雾',t.town?'城镇操作限 '+t.town+' 次':'城镇不限次','第 '+t.index+' 批'].join('   /   '))
    text('library',t.solutions?'累计 '+t.solutions+' 条胜局':'仍在寻解')
    const p=t.meeting
    text('frame',p?'原局第 '+p.round+' 轮首次预警　我方 '+p.army+' 名非主将部队，可见敌军 '+p.enemies+
      ' 名，主将身边三格内有 '+p.cover+' 名前排、'+p.heal+' 名治疗单位。':'原局未记录接战预警。')
    const menu=el('menu')
    menu.replaceChildren()
    let chosen=find(t),selected
    for(const q of [t.original,...t.cards.filter(c=>c.harbor),...t.cards.filter(c=>!c.harbor)]){
      const tr=menu.insertRow()
      const button=document.createElement('button')
      button.textContent=name(q)
      tr.insertCell().append(button)
      const fields=[q.first?q.first.round:'—',q.win?'胜':q.timeout?'超时':'负',q.rounds,q.losses,sum(q,'recruit'),
        sum(q,'hireHero'),sum(q,'use'),q.hits]
      for(const [j,v] of fields.entries()){
        const cell=tr.insertCell()
        cell.textContent=v
        if(j===1)cell.className=q.win?'good':q.timeout?'':'bad'
      }
      tr.onclick=()=>{
        if(selected)selected.removeAttribute('aria-current')
        selected=tr
        tr.setAttribute('aria-current','true')
        detail(t,q)
      }
      if(q===chosen)tr.click()
    }
  }
  function filter(keep){
    const mode=el('mode').value,n=Number(el('players').value)
    const term=el('query').value.trim().replace(/\s+/g,'')
    const fog=el('fog').value,arm=el('arm').value
    const sample=db.filter(t=>(!n||t.players===n)&&(!fog||t.fog===(fog==='yes')))
    summary(sample)
    rows=(arm?rowsFor(sample,arm):sample).filter(t=>(t.i+'/'+t.seat).startsWith(term)&&
      (mode==='all'||(mode==='found'&&!t.earlier&&t.solutions&&(!arm||t.cards.some(c=>c.name===arm&&c.win)))||(mode==='lost'&&t.original.win&&t.cards.some(c=>(!arm||c.name===arm)&&!c.win))||
      (mode==='save'&&!t.original.win&&t.cards.some(c=>(!arm||c.name===arm)&&c.win))||(mode==='pending'&&!t.solutions)))
    const example=rows.findIndex(t=>t.i===1542&&t.seat===1&&t.cards.some(c=>c.name==='revisit-grove'))
    at=keep?(example>=0?example:Math.max(0,rows.findIndex(t=>t.i===1271&&t.seat===2))):0
    render()
  }
  el('prev').onclick=()=>{if(at>0){at--;render()}}
  el('next').onclick=()=>{if(at+1<rows.length){at++;render()}}
  for(const [k,v] of Object.entries(arms))el('arm').add(new Option(v,k))
  const other=new Map()
  for(const t of db)for(const c of t.cards){
    if(c.harbor&&/^(counter|evade|revisit|limited|hold)-/.test(c.name))other.set(c.name,name(c))
  }
  for(const [k,v] of other)el('arm').add(new Option(v,k))
  for(const id of ['mode','players','query','fog','arm'])el(id).oninput=()=>filter(false)
  filter(true)
}
function page(rows,labels,summary){
  const safe=v=>JSON.stringify(v).replaceAll('<','\\u003c')
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>雾河战记 · 同局策略复盘</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f5ee;color:#192e2c;font:15px/1.6 system-ui,sans-serif}
main{max-width:1080px;margin:auto;padding:28px 24px 52px}h1,h2,h3,p{margin:0}h1{letter-spacing:.02em;font-size:28px}
header,nav,.line{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}
nav{margin:18px 0 20px}section,article{border-radius:15px;background:#fffefa;border:1px solid #dfe4da;padding:20px}
article{margin-top:16px}input,button,select{font:inherit;padding:7px 12px;border:1px solid #bccac2;background:white;color:inherit;border-radius:8px}
input{width:180px}button,select,tbody tr{cursor:pointer}button:disabled{opacity:.35;cursor:default}
button:hover:enabled,tbody tr:hover{background:#dfeee6}small,p,#meta{color:#536660;font-size:14px}
#library,.good{color:#006a51;font-weight:700}.bad{color:#a8492e}
.scroll{overflow-x:auto;margin:16px 0}#menu tr td:first-child button{white-space:nowrap}.scroll:has(#menu){max-height:354px}thead th{position:sticky;top:0;z-index:1}table{border-collapse:collapse;min-width:690px;width:100%;font-variant-numeric:tabular-nums}
td,th{padding:8px 10px;text-align:right;border-bottom:1px solid #e0e5de}
th{color:#49675e;background:#f1f4ee;font-weight:550}
td:first-child,th:first-child{text-align:left}td button{padding:0;background:transparent;border:0}
[aria-current]{background:#e3f1eb;box-shadow:inset 4px 0 #197d66}
#pair,.contacts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}
.contacts{padding-bottom:8px}.contacts p{padding:0 12px}#pair div{background:#eef4ef;border-radius:10px;padding:12px}#pair b{display:block}
#orders td,#orders th{text-align:left;vertical-align:top;cursor:auto}
#orders{table-layout:fixed}#orders td:first-child,#orders th:first-child{width:102px}
#orders td{overflow-wrap:anywhere;font-size:14px}#count{min-width:70px;text-align:center}
footer{padding:15px 2px}#frame{margin-top:6px}
@media(max-width:650px){main,section,article{padding:13px}nav{justify-content:flex-start}
header{display:block}h1{font-size:24px}h2{font-size:20px}input{width:100%}#pair,.contacts{grid-template-columns:1fr}
td:first-child,th:first-child{position:sticky;left:0;background:#f5f7ee}td,th{padding:8px}td:first-child{box-shadow:2px 0 #e4e9e0}}
</style>
<main><header><div><p>雾河战记　/　领主训练图</p><h1>同局改令与主将交锋</h1></div>
<p>180 张地图　·　540 个席位　·　${summary.all.won} 席找到胜法</p></header>
<article><div class="line"><h2>不限次城镇的六组对照</h2><div class="line"><select id="fog" aria-label="视野"><option value="">全部视野</option><option value="yes">有雾</option><option value="no">无雾</option></select><select id="players" aria-label="人数"><option value="">全部人数</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select></div></div>
<div class="scroll"><table><thead><tr><th>点方案看实局</th><th>席位</th><th>原胜</th><th>新胜</th><th>转胜</th><th>失胜</th><th>净增</th><th>当轮击杀 / 首攻敌将</th></tr></thead><tbody id="matrix"></tbody></table></div>
<p>按人数和视野统计全部对应训练席。最后一列只看我方首次普攻某位敌将后，当轮能否击杀这位敌将。下方可以单独筛选原局与改令后的胜负。</p></article>
<nav><input type="search" id="query" placeholder="图号或图号/席位" aria-label="查找地图和席位">
<select id="arm" aria-label="对照策略"><option value="">全部策略</option></select>
<select id="mode" aria-label="结果"><option value="all">全部结果</option><option value="found">本次新解</option><option value="save">有方案转胜</option><option value="lost">有方案丢掉原胜</option><option value="pending">仍无胜法</option></select>
<div class="line"><button id="prev">上一席</button><span id="count"></span><button id="next">下一席</button></div></nav>
<div id="body"><section><div class="line"><h2 id="title"></h2><span id="library"></span></div>
<div id="meta"></div><p id="frame"></p>
<div class="scroll"><table><thead><tr><th>点选方案</th><th>首改轮</th><th>结果</th><th>终局轮</th><th>阵亡</th><th>招募</th><th>雇佣</th><th>用物</th><th>普攻</th></tr></thead><tbody id="menu"></tbody></table></div>
<p>每行对应一次同席对局，所有玩家从分叉后重新行动。首改轮按实际指令比较。全程指令相同或原局显示横线。阵亡和动作均只统计本席。</p></section>
<article><div class="line"><h2 id="versus"></h2><small id="sign"></small></div><p id="timing"></p>
<div id="pair"><div>原局<b id="old"></b></div><div>所选方案<b id="new"></b></div></div>
<div class="contacts"><p id="contact0"></p><p id="contact1"></p></div><p id="return"></p><h3>经济与物品指令</h3>
<div class="scroll"><table id="orders"><thead><tr><th>类别</th><th>原局</th><th id="picked"></th></tr></thead><tbody id="details"></tbody></table></div>
<p>明细是整局各类指令次数，买卖次数按订单计。原局预警发生在己方回合开始时，表示已进入射程或敌人能靠近主将。雾区只统计可见敌军。</p></article></div>
<footer><p>累计胜局取自完整历史库。表内展示本次对照的方案，部分只在败局中尝试。各行可能拥有相同的指令序列。不能用表内胜局占比估算实战胜率。</p></footer></main>
<script>(${observe.toString()})(${safe(rows)},${safe(labels)})</script></html>`
}
export function run(key,verify=false){
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(home,'archive',key),rows=get(dir,'games'),summary=get(dir,'summary')
  assert.equal(summary.key,key)
  assert.equal(summary.games,digest(rows))
  const M=runtime(),labels={vigor:'强健',flurry:'连击',march:'疾行',temper:'精炼',citadel:'堡垒'}
  for(const set of [M.items,M.ecoBuildings,M.ecoResourceNames,M.commandTypes])
    for(const [key,t] of Object.entries(set))labels[key]=t.name?.zh||t.zh||key
  for(const row of rows)for(const t of [row.original,...row.cards]){
    for(const k of Object.keys(t.group.recruit??{}))labels[k]??=M.stats({type:k,side:0,branch:0}).name.zh
    for(const k of Object.keys(t.group.hireHero??{}))labels[k]??=M.heroInfo({hero:{id:k,level:1,talents:{}}})?.name.zh??k
  }
  const html=page(rows,labels,summary)
  const file=join(dir,'review-'+version([import.meta.url]).slice(0,12)+'.html')
  if(verify||existsSync(file))assert.equal(digest(readFileSync(file,'utf8')),digest(html))
  else writeFileSync(file,html,{flag:'wx'})
  console.log(file)
}
if(import.meta.main)run(process.argv[2],process.argv.includes('--verify'))
