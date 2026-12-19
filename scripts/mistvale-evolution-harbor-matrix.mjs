// Offline review. The page receives scores and concise command summaries
// only. Verify every branch against its sealed game before aggregating.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {Script} from 'node:vm'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {id,home} from './mistvale-evolution-harbor-games.mjs'
import {setup,families,additional} from './mistvale-evolution-harbor-family.mjs'
import {distribution} from './mistvale-evolution-harbor-breakdown.mjs'

const revision=version([import.meta.url,...['harbor-family','harbor-league','harbor-breakdown',
  'harbor-contact','harbor-train','harbor-window','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const familyNames={approach:'提前接近',saving:'留资突击',shelter:'布防护将',opportunity:'择机接战'}
const arms={
  base:['原局','分阶段部署与集火，保留原有后备策略。'],
  surge:['双人先行','第 2 轮起选两人前移，预备距离 13 格。'],
  column:['四人纵队','第 1 轮起选四人前移，预备距离 9 格。'],
  solo:['单兵侦察','第 3 轮起选一人前移，预备距离 10 格。'],
  salvo:['两人突击','第 5 轮留资，第 6 轮两人突击。'],
  cross:['三人掩护','第 5 轮留资，第 6 轮三人突击，先安排护卫。'],
  reserve:['多等一轮','第 5、6 轮留资和布防，第 7 轮两人突击。'],
  rampart:['城堡布防','第 5 轮起加强主将，优先守城。'],
  grove:['林地布防','第 5 轮起加强主将，提高林地站位的优先级。'],
  pickets:['提前警戒','第 4 轮起安排护卫，不额外为主将购置装备。'],
  watch:['主队观察','第 5 轮起三人准备，逐轮比较进攻、侦察和守备。'],
  march:['先遣观察','第 2 轮起两人先行，第 5 轮起逐轮评估。'],
  widen:['先遣扩编','第 2 轮起两人先行，第 5 轮起改选三人评估。']
}
const effects={move:'移动',end:'结束回合',recruit:'招募',hireHero:'雇佣',buy:'买入',sell:'卖出',
  capital:'升级主城',levelHero:'英雄升级',craft:'制作',train:'训练',order:'军令',use:'使用',
  build:'建造',project:'工程',heritage:'传承',upgrade:'升级',bond:'绑定',promote:'晋升',
  attack:'攻击',skill:'施技',talent:'天赋',equip:'装备',unequip:'卸下'}
const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
const all=['base',...Object.values(families).flat()]
function labelsFor(M){
  const labels={leader:'主将',citadel:'堡垒',trade:'商路',beacon:'灯塔'}
  for(const set of [M.items,M.ecoBuildings,M.ecoResourceNames,M.economy.courses,M.commandTypes,M.skills])
    for(const [name,v] of Object.entries(set??{}))labels[name]=v.name?.zh??v.zh??name
  function unit(name){return labels[name]??=M.stats({type:name,side:0,branch:0}).name.zh}
  function title(a){
    const key=a.type??a.order??a.item??a.hero??a.skill??a.talent??a.method
    if(a.kind==='hireHero')return M.heroInfo({hero:{id:key,level:1,talents:{}}})?.name.zh??key
    if(a.kind==='recruit'||a.kind==='bond')return unit(key)
    return labels[key]??key??''
  }
  const action=a=>[
    a.id!=null?'#'+a.id:'',effects[a.op??a.kind]??a.kind,title(a),
    a.amount?'×'+a.amount:'',a.branch!=null?'分支 '+a.branch:'',
    a.index!=null?'槽位 '+a.index:'',a.attack!=null?'招式 '+(a.attack+1):'',
    a.x!=null?'('+a.x+', '+a.y+(a.z?', '+a.z:'')+')':'',a.target!=null?'→ #'+a.target:''
  ].filter(Boolean).join(' ')
  return {action,title,unit}
}
export function divergence(base,next,seat,describe){
  const at=next.findIndex((a,i)=>!isDeepStrictEqual(a,base[i]))
  if(at<0){assert.equal(base.length,next.length);return null}
  const [k,r,before]=base[at],[who,round,after]=next[at]
  assert.deepEqual([k,who,r],[seat,seat,round])
  return {at,round,before:describe(before),after:describe(after)}
}
export function detail(one,base,seat,contact,labels){
  const {trace}=one.data
  const first=divergence(base.data.trace,trace,seat,labels.action)
  const items={},recruits={},heroes={},train={},build={},uses={}
  let step=null,attack=null
  for(const [k,r,a] of trace){
    if(k!==seat)continue
    if(a.kind==='attack')attack??=r
    if(a.kind==='move')step??=r
    const into=({recruit:recruits,hireHero:heroes,use:items,train,build,upgrade:build,capital:build})[a.op??a.kind]
    if(!into)continue
    const key=labels.title(a)
    into[key]=(into[key]??0)+1
    if(a.kind==='use')uses[a.item]=(uses[a.item]??0)+1
  }
  const contactAt=e=>{
    if(!e)return null
    const [owner,r,a]=trace[e.offset]
    assert.deepEqual([owner,r,a.kind,a.id,a.target],[e.actor,e.round,'attack',e.attacker,e.target])
    return {round:r,actor:owner,unit:labels.unit(e.type),attacker:a.id,target:a.target,
      killed:e.killed,hits:e.hits,refills:e.refills,horns:e.horns,hp:e.hp}
  }
  const windows=one.observations.filter(t=>t.value.stage==='window').map(({value:t})=>[t.round,t.mode])
  return {first,attack,step,items,uses,train,recruits,heroes,build,windows,
    out:contactAt(contact.out),in:contactAt(contact.in),six:contact.six?.cash??null}
}
function load(row,map,arm,db,base){
  const {dir,key,weights}=db,seat=arm==='base'?null:row.seat
  const name=map.i+'-'+(seat??'all')+'.json.gz'
  const entry=packed(join(dir,arm,name)),{request,link,one,receipt}=entry
  const job=arm==='base'?{map,arm,seat}:{map,seat,arm}
  const expected=additional.includes(arm)?digest([key,{map,seat,name:arm}]):digest([key,job,weights])
  assert.equal(request,expected)
  assert.equal(link,digest([request,one,receipt]))
  assert.equal(link,row.links[arm])
  assert.equal(one.data.terrain,map.terrain)
  if(base)assert.equal(one.data.combat,base.data.combat)
  assert.deepEqual(terminal(one.data,row.seat),row.results[arm])
  return one
}
export function collect(){
  const f=setup(),source=join(home,'league',f.plan.source)
  const league=get(source,'plan'),rows=get(f.dir,'rows'),summary=get(f.dir,'summary')
  assert.deepEqual(f.plan,get(f.dir,'plan'))
  assert.equal(digest(league),f.plan.source)
  assert.equal(league.weights,f.plan.weights)
  assert.equal(summary.key,f.key)
  assert.equal(summary.hash,digest(rows))
  assert.deepEqual(rows.map(id),f.rows.map(id))
  assert.equal(new Set(rows.map(id)).size,162)
  const byMap=new Map(league.maps.map(m=>[m.i,m]))
  const first={dir:source,key:f.plan.source,weights:league.weights}
  const M=runtime(),labels=labelsFor(M),output=[]
  assert.equal(digest(get(source,'weights')),league.weights)
  assert.equal(digest(get(f.dir,'weights')),f.plan.weights)
  const originals=new Map()
  for(const row of rows){
    const {index,i,seat,players,results,contact}=row
    const map=byMap.get(i)
    assert.deepEqual([map.index,map.config.sides],[index,players])
    assert.ok(seat>=0&&seat<players)
    assert.equal(map.config.victory,'leaders')
    assert.ok(!map.config.townLimits?.actions)
    if(!originals.has(i))originals.set(i,load(row,map,'base',first))
    const base=originals.get(i)
    assert.equal(row.links.base,rows.find(t=>t.i===i).links.base)
    assert.deepEqual(terminal(base.data,seat),results.base)
    const cards={},scores={}
    const names=Object.keys(results)
    assert.deepEqual(names.sort(),all.slice().sort())
    for(const arm of all){
      const db=additional.includes(arm)?f:first
      const one=arm==='base'?base:load(row,map,arm,db,base)
      const {win,rounds,losses,timeout,hash}=results[arm]
      scores[arm]={win,rounds,losses,timeout,hash}
      cards[arm]=detail(one,base,seat,contact[arm],labels)
      assert.equal(!!cards[arm].first,hash!==results.base.hash)
    }
    output.push({i,seat,index,players,fog:map.config.fog,mode:map.config.mode,results:scores,contact:cards})
  }
  assert.equal(originals.size,54)
  return {rows:output,plan:{revision,source:f.key,hash:summary.hash,league:f.plan.source}}
}


function matrix(rows,families,familyNames,arms){
  const el=id=>document.getElementById(id)
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const opt=(id,text)=>`<option value="${id}">${esc(text)}</option>`
  const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
  const fogNames={off:'无雾',partial:'部分迷雾',all:'全迷雾'}
  const round=r=>r?`第 ${r} 轮`:'—'
  const modes={prepare:'筹备',guard:'守备',scout:'侦察',attack:'进攻'}
  const text=counts=>Object.entries(counts).map(([k,v])=>esc(k)+(v>1?' ×'+v:'')).join('、')||'—'
  const badge=(word,cls)=>`<b class="badge ${cls}">${word}</b>`
  const mark=s=>s.timeout?badge('超时','part'):s.win?badge('胜','yes'):badge('负','no')
  const end=s=>s.timeout?'超时':s.win?'胜':'负'
  const identify=t=>`${t.i}-${t.seat}`
  const keys=Object.keys(families)
  let chosen=keys[0],group=[],list=[]
  function count(t){return sum(families[chosen],k=>t.results[k].win)}
  function scenarios(){
    const size=el('players').value,batch=el('batch').value,fog=el('fog').value
    group=rows.filter(t=>(!size||t.players===+size)&&(!fog||t.fog===fog)&&
      (!batch||batch==='first'&&t.index<49||batch==='later'&&t.index>=49||t.index===+batch))
    el('count').textContent=`${new Set(group.map(t=>t.i)).size} 张图 · ${group.length} 个席位`
    let stats
    for(const family of keys){
      const s=distribution(group,families[family])
      const button=el(family)
      const selected=family===chosen
      if(selected)stats=s
      button.setAttribute('aria-pressed',String(selected))
      const values=[s.buckets[3],s.mixed,s.buckets[0]]
      button.innerHTML=`<span class="family">${familyNames[family]}</span>
        <span class="bar">${values.map((v,j)=>`<i class="c${j}" style="width:${100*v/(group.length||1)}%"></i>`).join('')}</span>
        <span class="counts">${values.map((n,j)=>`<span>${['全胜','部分胜','全败'][j]} <b>${n}</b></span>`).join('')}</span>`
    }
    const {scores,total,range,union,onlyExtra,different,buckets}=stats
    el('name').textContent=familyNames[chosen]
    el('results').innerHTML=['base',...families[chosen]].map(k=>{
      const s=scores[k]
      const cells=[`<b>${arms[k][0]}</b><small>${arms[k][1]}</small>`,
        `<strong>${s.wins} / ${total}</strong>`,pct(s.wins,total),k==='base'?'—':`+${s.gain} / −${s.drop}`,
        k==='base'?'—':s.unique,s.rounds??'—',s.losses??'—',`${s.converted} / ${s.shots}`,s.timeout]
      return `<tr>${cells.map(v=>`<td>${v}</td>`).join('')}</tr>`
    }).join('')
    el('coverage').innerHTML=total?`固定选一种最多赢 <b>${range[1]}</b> 席。三种走法合起来至少赢过一次的有 <b>${union}</b> 席，额外覆盖 <b>${onlyExtra}</b> 席。`:'该筛选范围没有记录。'
    el('different').textContent=`${different} 席出现不同的指令序列，${buckets[1]} 席只有一种走法赢，${buckets[2]} 席有两种走法赢。`
    const kind=el('outcome'),prior=kind.value
    kind.innerHTML=[['','全部席位'],['mixed','部分胜'],['all','全胜'],['none','全败'],['rescue','原局未胜，换走法获胜'],
      ['drop','原局胜，换走法丢胜'],['miss','原局和三种走法均未胜'],
      ...families[chosen].map(k=>[k,'只有'+arms[k][0]+'胜'])].map(([k,v])=>opt(k,v)).join('')
    kind.value=Array.from(kind.options).some(o=>o.value===prior)?prior:''
    seats()
  }
  function seats(){
    const outcome=el('outcome').value
    const sel=el('seat'),previous=sel.value
    const rank=t=>{const n=count(t);return n===1?0:n===2?1:n===0?2:3}
    list=group.filter(t=>{
      const n=count(t)
      if(!outcome)return true
      if(outcome==='mixed')return n>0&&n<3
      if(outcome==='all')return n===3
      if(outcome==='none')return n===0
      if(outcome==='rescue')return !t.results.base.win&&n>0
      if(outcome==='drop')return t.results.base.win&&n<3
      if(outcome==='miss')return !t.results.base.win&&n===0
      return n===1&&t.results[outcome].win
    }).sort((a,b)=>rank(a)-rank(b)||a.index-b.index||a.i-b.i||a.seat-b.seat)
    sel.innerHTML=list.map(t=>opt(identify(t),`第 ${t.index} 批 · 图 ${t.i} · ${t.players} 人 · 席 ${t.seat+1} · 原${end(t.results.base)} · ${count(t)}/3 胜`)).join('')
    if(list.some(t=>identify(t)===previous))sel.value=previous
    sel.disabled=!list.length
    detail()
  }
  function contact(e){
    if(!e)return '—'
    return `${round(e.round)} · ${esc(e.unit)} #${e.attacker} → #${e.target}<br>`+
      `目标生命 ${e.hp} · 攻击 ${e.hits} 次 · ${e.killed?'当轮击杀':'当轮存活'}<small>首击前补给 ${e.refills} 次 · 同轮号角或沙漏 ${e.horns} 次</small>`
  }
  function detail(){
    const pos=el('seat').selectedIndex,t=list[pos]
    el('prev').disabled=pos<=0
    el('next').disabled=pos<0||pos>=list.length-1
    el('detail').hidden=!t
    el('where').textContent=t?`${pos+1} / ${list.length}　${fogNames[t.fog]} · ${t.mode==='city'?'城战':'野战'} · 实际席位编号 ${t.seat}`:'没有匹配的席位，请调整筛选条件。'
    if(!t)return
    const names=['base',...families[chosen]]
    function line(title,describe){
      return `<tr><th scope="row">${title}</th>${names.map(k=>`<td>${describe(t.contact[k],t.results[k],k)}</td>`).join('')}</tr>`
    }
    el('compare').innerHTML='<thead><tr><th>同图同席</th>'+names.map(k=>`<th>${arms[k][0]}</th>`).join('')+'</tr></thead><tbody>'+
      line('终局',(_,s)=>`${mark(s)} ${s.rounds} 轮 · 阵亡 ${s.losses}`)+
      line('首处分歧',({first:f},_,k)=>k==='base'?'对照指令':f?
        `<b>${round(f.round)} · 第 ${f.at+1} 条</b><small>原局　${esc(f.before)}</small>改为　${esc(f.after)}`:'指令与原局一致')+
      line('首次移动 / 攻击',c=>`${round(c.step)} / ${round(c.attack)}`)+
      line('首次攻敌将',c=>contact(c.out))+
      line('我将首次遇袭',c=>contact(c.in))+
      line('第 6 轮可用资金',c=>c.six??'—')+
      line('关键补给',c=>`疾风露 ${c.uses.elixir??0} · 风行香 ${c.uses.tailwind??0}<br>云海号角 ${c.uses.skyhorn??0} · 逆流沙漏 ${c.uses.hourglass??0}`)+
      line('招募',c=>text(c.recruits))+line('雇佣英雄',c=>text(c.heroes))+
      line('建设及升级',c=>text(c.build))+line('训练',c=>text(c.train))+
      line('使用道具',c=>text(c.items))+
      line('逐轮决策',c=>c.windows.map(([r,v])=>`${r} 轮${modes[v]??esc(v)}`).join('、')||'—')+'</tbody>'
  }
  for(const id of ['players','batch','fog'])el(id).onchange=scenarios
  for(const k of keys)el(k).onclick=()=>{chosen=k;scenarios()}
  el('outcome').onchange=seats
  el('seat').onchange=detail
  for(const [id,delta] of [['prev',-1],['next',1]])el(id).onclick=()=>{el('seat').selectedIndex+=delta;detail()}
  scenarios()
}

export function page(rows){
  const safe=v=>JSON.stringify(v).replaceAll('<','\\u003c')
  const script=['const sum='+sum.toString(),distribution.toString(),
    `(${matrix.toString()})(${[rows,families,familyNames,arms].map(safe).join(',')})`].join(';\n')
  new Script(script)
  const batches=[...new Set(rows.map(t=>t.index))].sort((a,b)=>a-b)
  return `<!doctype html>
<html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>雾谷对局复盘 · 同一策略，三种走法</title>
<style>
*{box-sizing:border-box}
:root{font:15px/1.65 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;color:#1c3444;background:#eff3f3;--teal:#12655d;--line:#dbe4e5;--muted:#566d79}
body,h1,h2,p{margin:0}
header{background:#133647;color:white;border-bottom:4px solid #49b29a}
main,header>div{width:min(1240px,94%);margin:auto}
header>div{padding:29px 0}
header p{color:#b9d4d8}
header b{font:600 12px/1.8 monospace;letter-spacing:.17em;color:#88e6cd}
h1{letter-spacing:.025em;font-size:clamp(25px,4vw,34px)}
h2{font-size:21px}
main{padding:20px 0}
section{border:1px solid var(--line);border-radius:13px;padding:21px;background:white;margin:14px 0}
.flex{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#count{margin-left:auto;color:var(--teal);font-weight:bold}
select,button{font:inherit;cursor:pointer;color:inherit;background:#fff;border:1px solid #bfd1d5;border-radius:8px;padding:6px 11px;min-height:41px;max-width:100%}
label{white-space:nowrap;max-width:100%}
select{margin-left:6px}
button:hover:not(:disabled),select:hover:not(:disabled){border-color:var(--teal)}
:focus-visible{outline:3px solid #d88b14;outline-offset:2px}
button:disabled,select:disabled{opacity:.55;cursor:default}
#families{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:14px}
#families button{text-align:left;padding:15px}
[aria-pressed=true]{box-shadow:0 0 0 1px var(--teal);border-color:var(--teal);background:#e5f6f1;color:#0c524d}
.family{font-weight:bold;font-size:18px}
[aria-pressed=true] .family:after{content:"✓";float:right}
.bar{display:flex;height:9px;overflow:hidden;border-radius:10px;margin:9px 0}
.c0{background:#19967c}.c1{background:#f1b553}.c2{background:#bd6666}
.counts{display:flex;justify-content:space-between;gap:6px;font-size:13px;flex-wrap:wrap}
.counts b{font-size:16px}
.note,small,footer{color:var(--muted);font-size:13px}
small{display:block;margin:3px 0;font-weight:400}
.note{margin-top:10px}
.ink,#coverage b{color:var(--teal)}
#coverage{margin:8px 0 0}
#different{margin:2px 0 12px}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:separate;border-spacing:0;font-size:14px;text-align:center}
#stats{white-space:nowrap}
td,th{border-bottom:1px solid var(--line);padding:10px 11px}
tr:last-child td,tbody tr:last-child th{border-bottom:0}
th{background:#eef4f5;color:#455d69;font-weight:600}
#stats :is(th,td):first-child{white-space:normal;min-width:224px;max-width:300px;text-align:left}
#stats tbody tr:first-child{background:#fafbfc}
#actions{margin:12px 0 0;gap:8px}
#where{margin:8px 0}
#compare{table-layout:fixed;min-width:1000px;text-align:left}
#compare td{vertical-align:top;overflow-wrap:anywhere}
#compare th:first-child{position:sticky;left:0;width:136px}
#compare tbody tr:nth-child(even){background:#f8fafb}
.badge{border-radius:5px;padding:2px 7px}
.yes{background:#ceeee3;color:#095f49}.part{background:#ffe9b8;color:#804b01}.no{background:#fbe0de;color:#89362f}
summary{cursor:pointer;color:var(--teal);font-weight:600}
footer{padding:3px 5px 20px}
@media(max-width:1020px){#families{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){
  section{padding:12px}
  #count{margin:0}
  .flex{gap:8px}
  #families{gap:8px}
  #families button{padding:10px}
  .family{font-size:16px}
  .counts{font-size:12px;gap:3px}
  .counts b{display:block;font-size:14px}
  #seat,#outcome{margin:0;width:100%}
  #compare{min-width:930px}
  #compare th:first-child{width:88px}
  #stats :is(th,td):first-child{min-width:165px}
}</style></head>
<body>
<header><div><b>MISTVALE　/　HARBOR</b><h1>同一策略，三种走法</h1>
<p>固定地图、席位和对手策略，只替换这一席的走法。选择一组策略，比较原局与三次完整对局。</p></div></header>
<main>
<div class="flex">
<label>人数<select id="players"><option value="">全部</option><option value="2">双人</option><option value="3">三人</option><option value="4">四人</option></select></label>
<label>批次<select id="batch"><option value="">全部</option><option value="first">前六批 · 43–48</option><option value="later">后三批 · 49–51</option>${batches.map(i=>`<option value="${Number(i)}">第 ${Number(i)} 批</option>`).join('')}</select></label>
<label>视野<select id="fog"><option value="">全部</option><option value="off">无雾</option><option value="partial">部分迷雾</option><option value="all">全迷雾</option></select></label>
<span id="count" aria-live="polite"></span></div>
<div id="families" role="group" aria-label="选择策略">${Object.keys(families).map(k=>`<button id="${k}"></button>`).join('')}</div>
<p class="note">按席位计数。三次都赢为全胜，只赢一两次为部分胜，一次也没赢为全败。超时计为未胜，另列次数。原局不参与分组。</p>
<section><h2><span class="ink" id="name"></span> · 走法互补</h2>
<p id="coverage"></p><p class="note" id="different"></p>
<div class="scroll"><table id="stats"><thead><tr>
<th>走法与预设条件</th><th>胜 / 总席位</th><th>胜率</th><th>挽回 / 丢胜</th><th>独赢</th><th>胜局轮数</th><th>胜局阵亡</th><th>当轮击杀 / 攻将</th><th>超时</th>
</tr></thead><tbody id="results"></tbody></table></div>
<p class="note">挽回与丢胜均和原局比较。独赢只比较三种走法。胜局轮数和阵亡取各自胜局的中位数，获胜的席位可能不同。攻将统计首次普攻敌将的对局，其中当轮由该方击杀同一目标的计入分子。</p>
</section>
<section><h2>逐席复盘</h2><p class="note">这里的筛选只影响下方复盘，优先显示只有一种走法能赢的席位。切换策略时尽量保留当前席位。</p>
<div class="flex" id="actions">
<select id="outcome" aria-label="选择复盘结果"></select><select id="seat" aria-label="选择复盘席位"></select>
<button id="prev">上一席</button><button id="next">下一席</button></div>
<p class="note" id="where" aria-live="polite"></p>
<div id="detail"><div class="scroll"><table id="compare"></table></div>
<details class="note"><summary>如何读这些动作</summary>
<p>首处分歧显示该走法首次偏离原局的全局指令序号，从 1 开始，包含各方指令。首次攻击、攻将和遇袭只统计普攻。攻击次数按当轮出手方对同一目标的普攻次数计算。首击前补给只统计当轮出手方使用的疾风露与风行香。</p>
<p>资金取该席第 6 轮行动前的可用余额。道具、招募与训练等记录统计全局内该席实际执行次数。逐轮决策仅列出有策略记录的轮次。横线表示没有对应动作或记录。</p>
</details></div></section>
<footer>仅用于训练复盘。多种走法合并覆盖是看完结果后的统计，不能当作实战胜率。同图各席共享原局，不能视为独立地图。</footer>
</main><script>${script}</script></body></html>`
}
export function run(verify=false){
  const {rows,plan}=collect(),key=digest(plan),dir=join(home,'matrix',key)
  const html=page(rows)
  const totals=Object.fromEntries(Object.entries(families).map(([k,a])=>[k,distribution(rows,a)]))
  const summary={key,plan,html:digest(html),maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,totals}
  if(!verify)mkdirSync(dir,{recursive:true})
  store(dir,'index.html',html,verify)
  store(dir,'summary.json',JSON.stringify(summary,null,2)+'\n',verify)
  console.log(JSON.stringify({dir,key,hash:summary.html,maps:summary.maps,seats:summary.seats}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
