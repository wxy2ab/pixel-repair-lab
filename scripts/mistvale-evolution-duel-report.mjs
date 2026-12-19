// Read only frozen tactical branches. Terminal and duration labels are
// rendered locally, never imported into the live player or data builder.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {fileURLToPath} from 'node:url'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {readGames} from './mistvale-evolution-duel-games.mjs'
import {readFollow} from './mistvale-evolution-duel-follow.mjs'

const file=fileURLToPath(new URL('../training/mistvale/evolution/duels/增益实战.html',import.meta.url))
const arms=['reset','matrix']

// readGames includes the verified duel-book. Join by original book index,
// not by row in the paired subset, and require exactly one label per cast.
export function panel(group,games=readGames(group),follow=readFollow(group)){
  assert.ok(['train','test'].includes(group))
  const {b,rows,receipt}=games
  assert.equal(b.plan.group,group)
  assert.equal(follow.plan.group,group)
  assert.equal(follow.plan.source,digest(receipt))
  assert.equal(follow.plan.offers,b.hash)
  assert.equal(follow.plan.controls,b.plan.key)
  assert.equal(follow.summary.hash,digest(follow.rows))
  assert.deepEqual(rows.map(r=>r.j),b.rows.flatMap((r,j)=>
    r.events.length&&(group==='train'||!r.original.win)?[j]:[]))
  const labels=new Map(follow.rows.map(l=>[l.j+'/'+l.arm,l]))
  assert.equal(labels.size,follow.rows.length)
  const cases=rows.map(r=>{
    const book=b.rows[r.j],event=book.events[0]
    for(const k of ['id','i','seat','players','terrain','original'])assert.deepEqual(r[k],book[k])
    const {point,features,before,scores,prior,gap,board,count}=event
    const {round,offset,options,original}=point
    assert.deepEqual(options.reset,[original])
    assert.equal(options.matrix.length,1)
    assert.notDeepEqual(options.matrix[0],original)
    assert.equal(options.matrix[0].id,original.id)
    assert.equal(board.round,round)
    const casts={}
    for(const arm of arms){
      const key=r.j+'/'+arm,l=labels.get(key),a=options[arm][0]
      assert.ok(r[arm].complete&&r[arm].issued===1)
      if(a.kind==='attack'){
        assert.equal(l,undefined)
        continue
      }
      assert.ok(a.kind==='skill'&&l,'Missing status '+key)
      assert.deepEqual([l.group,l.id,l.i,l.seat,l.players,l.terrain,l.round,l.offset,l.original,l.link,l.hash],
        [group,r.id,r.i,r.seat,r.players,r.terrain,round,offset,r.original.hash,r.links[arm],r[arm].hash])
      const f=arm==='matrix'?features:before
      assert.deepEqual([l.caster,l.target,l.skill,l.static.gain,f[l.kind]],[a.id,a.target,a.skill,f.gain,1])
      assert.equal(l.total.count,l.events.length)
      assert.equal(l.noExchange,!l.events.length)
      assert.equal(l.immediate.count,l.events.filter(e=>e.round===round).length)
      assert.ok(l.events.every(e=>e.offset>offset&&e.round>=round))
      assert.ok(Math.abs(l.total.net-l.immediate.net-l.later.net)<1e-8)
      casts[arm]=l
      labels.delete(key)
    }
    const {own,foes,lordHp,fog,gold}=board
    return {...r,casts,round,offset,actions:{reset:original,matrix:options.matrix[0]},
      visible:{own,foes,lordHp,fog,gold,count,gap},before,features,prior,scores}
  })
  assert.equal(labels.size,0)
  const unique=(a,k)=>new Set(a.map(r=>r[k])).size
  assert.equal(unique(cases,'id'),cases.length)
  return {group,all:b.rows.length,maps:unique(b.rows,'terrain'),pairedMaps:unique(rows,'terrain'),
    losses:b.rows.filter(r=>!r.original.win).length,offered:b.rows.filter(r=>r.events.length).length,
    cases,refs:{book:b.hash,games:receipt.results,follow:follow.summary.hash}}
}

function explore(data){
  'use strict'
  const $=id=>document.getElementById(id)
  const h=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const fmt=(n,plus=false)=>Math.abs(n)<1e-8?'0':(n>0&&plus?'+':'')+(Math.abs(n)<.005?n.toFixed(4):n.toFixed(2))
  const diff=n=>fmt(n,true)
  const arms=['original','reset','matrix'],branches=arms.slice(1)
  const names={original:'原局',reset:'原招重排',matrix:'矩阵改招'}
  const verb={buff:'增益',debuff:'减益'}
  const reasons={expired:'到期',gone:'离场',removed:'被移除',terminal:'终局'}
  const action=(r,k)=>{
    const a=r.actions[k],l=r.casts[k]
    return `${a.id} 号${l?'施放「'+h(l.name)+'」':'普攻'} → ${a.target} 号`
  }
  const pairs=r=>Object.values(r.casts)
  const n=(a,f)=>a.filter(f).length
  const sign=(r,a,b)=>Number(r[a].win)-Number(r[b].win)
  const result=(r,a,b)=>['翻败','同胜负','翻胜'][sign(r,a,b)+1]
  const kind=r=>pairs(r).map(l=>verb[l.kind]+'·'+h(l.name)).join(' / ')||'普攻换招'
  const outcome=o=>`<b class="${o.win?'win':'loss'}">${o.win?'胜':'负'}</b>${o.timeout?' · 超时':''}`
  const reading=(a,b,c)=>`<div><strong>${a}</strong><small>${b}</small>${c}</div>`
  function intro(p,masked){
    const a=p.cases,c=a.flatMap(pairs)
    const matches=(k,b)=>`较${names[b]}翻胜 ${n(a,r=>sign(r,k,b)>0)} · 翻败 ${n(a,r=>sign(r,k,b)<0)}`
    $('pool').innerHTML=`${p.maps} 张图 · ${p.all} 席 · ${p.offered} 席有提议 · ${a.length} 席三线齐全（${p.pairedMaps} 图）`+
      (p.group==='train'?'。训练组收录有提议的全部原局。':`。留出组从 ${p.losses} 场原败局中选出有提议的样本，无法观察相对原局的翻败。`)
    $('scores').innerHTML=masked?'':arms.map((k,j)=>reading(names[k],`${n(a,r=>r[k].win)} 胜 / ${a.length} 席`,
      j?matches(k,'original')+(j===2?'<br>'+matches(k,'reset'):''):'原指令 · 保留原队列')).join('')
    $('scope').innerHTML=masked?'仅展示首个候选点当时可见的局面与估算。留出组的入选条件本身含原局结果。':
      `整组共 ${n(a,r=>pairs(r).length)} 席涉及增减益，两个分支合计 ${c.length} 次施法。`+
      `其中 ${n(c,l=>l.noExchange)} 次无相关交锋，${n(c,l=>l.unchanged)} 次有交锋但期望不变，${n(c,l=>l.delayedOnly)} 次仅后续回合起效。`
    $('refs').innerHTML=Object.entries(p.refs).map(([key,value])=>`<div>${key} <code>${h(value)}</code></div>`).join('')
  }
  function forecast(r,k){
    const f=k==='matrix'?r.features:r.before,s=k==='matrix'?r.scores:r.prior
    const what=f.attack?
      `期望打出 ${fmt(f.dealt)} · 承受 ${fmt(f.taken)} · 击杀 ${(f.kill*100).toFixed(1)}%`:
      `耗 ${f.spCost} 技力 · 预计 ${f.duration} 回合 · 协同 ${f.support} 人`
    return `<div><h3>${k==='reset'?'原动作':'矩阵候选'}　${action(r,k)}</h3>
      ${f.targetLord?'主将':f.targetHero?'英雄':'单位'}生命 ${f.targetHp}/${f.targetMax} · 距离 ${f.distance} 格<br>
      ${what}<br>静态收益 ${diff(f.gain)} · 行动代价项 ${diff(f.cost)}<br>
      净伤分 ${fmt(s.net)} · 击杀分 ${fmt(s.kill)} · 协同分 ${fmt(s.support)}</div>`
  }
  function follow(r,k,l){
    const note=l.noExchange?'无相关交锋':l.unchanged?'有交锋，期望不变':l.delayedOnly?'仅后续回合起效':'本回合已起效'
    const change=(name,v)=>`<tr><td>${name}</td><td>${v.count}</td><td>${diff(v.dealt)}</td><td>${diff(-v.taken)}</td><td>${diff(v.net)}</td></tr>`
    const rows=l.events.map(e=>`<tr><td>${e.round} / ${e.offset+1}</td><td>${e.ownAttack?'己':'敌'} ${e.id}→${e.target}${e.counter?' · 反击':''}</td>
      <td>${fmt(e.withStatus.net)}</td><td>${fmt(e.withoutStatus.net)}</td><td>${diff(e.net)}</td></tr>`).join('')
    return `<div class="cast"><h3>${names[k]} · ${verb[l.kind]}「${h(l.name)}」 <em>${note}</em></h3>
      <p>施法前预计 ${diff(l.static.gain)}，沿实战路径归因 ${diff(l.total.net)}，偏差 ${diff(l.deviation)}。${l.skipped?'另跳过 '+l.skipped+' 次第三方交锋。':''}</p>
      <table><thead><tr><th>持续期</th><th>交锋</th><th>增伤</th><th>减伤</th><th>净增</th></tr></thead>
      <tbody>${change('同回合',l.immediate)+change('后续回合',l.later)+change('合计',l.total)}</tbody></table>
      <p>${l.ends.map(e=>`${e.id} 号于第 ${e.round} 回合${reasons[e.reason]}`).join(' · ')}</p>
      ${rows?`<details><summary>逐次交锋 · 期望净伤</summary>
      <table><thead><tr><th>回合 / 步</th><th>先手 → 目标</th><th>带状态</th><th>去状态</th><th>差值</th></tr></thead><tbody>${rows}</tbody></table></details>`:
      '<p>状态存续期间没有涉及我方的相关普攻，无法据此判断其他用途。</p>'}</div>`
  }
  function detail(r,masked){
    if(!r)return '<p role="status">没有匹配的席位。可更换地图编号、技能或胜负筛选。</p>'
    const v=r.visible
    const header=`<h2>图 ${r.i} · 席 ${r.seat} <span>第 ${r.round} 回合 · 全局第 ${r.offset+1} 步</span></h2>
      <p>${r.players} 方 · ${v.fog?'有雾':'明图'} · 己方 ${v.own} 人 · 可见敌方 ${v.foes} 人 · 主将生命 ${v.lordHp} · 金币 ${v.gold}</p>
      <div class="twins">${branches.map(k=>forecast(r,k)).join('')}</div>
      <p>同一人共 ${v.count} 个合法选项。候选比分差 ${diff(v.gap)}，按净伤 30%、击杀 45%、协同 25% 加权。静态收益尚未扣行动代价。</p>`
    if(masked)return header
    const outcomes=arms.map(k=>{
      const b=r[k]
      return `<tr><td>${names[k]}</td><td>${outcome(b)}</td><td>${b.rounds}</td><td>${b.losses}</td><td>${b.actions}</td></tr>`
    }).join('')
    const compared=(a,b)=>`<span>${names[a]}比${names[b]} <strong>${result(r,a,b)}</strong></span>`
    const notes=branches.filter(k=>r.casts[k]).map(k=>follow(r,k,r.casts[k])).join('')
    return header+`<h3>走到终局</h3><table><thead><tr><th>路径</th><th>结局</th><th>回合</th><th>己方损失</th><th>全局指令</th></tr></thead>
      <tbody>${outcomes}</tbody></table>
      <p class="compare">${compared('matrix','original')}${compared('matrix','reset')}${compared('reset','original')}</p>
      <p>原局保留队列。重排先照走原动作，改招先换动作，两者随后都重新规划。${r.reset.hash===r.original.hash?'重排与原局全程指令一致。':''}</p>
      ${notes?'<h3>状态追踪 · 单位为期望生命值</h3>'+notes:'<p>两条分支均为普通攻击，没有新增状态可追踪。</p>'}
      <details><summary>该席复核标识 · ${h(r.id)} · offset ${r.offset}</summary>
      <code>terrain ${h(r.terrain)}</code><br>${arms.map(k=>`<code>${names[k]} ${h(r[k].hash)}</code>`).join('<br>')}</details>`
  }
  let selected=null
  function refresh(){
    const p=data[$('group').value],masked=$('mask').checked,q=$('query').value.trim().toLowerCase()
    if(masked)$('flip').value=''
    $('flip').disabled=masked
    const filter=$('flip').value,k=$('kind').value,players=Number($('players').value)
    const rows=p.cases.filter(r=>{
      if(players&&r.players!==players)return false
      if(q&&(/^\d+$/.test(q)?r.i!==Number(q):![r.id,r.i+'/'+r.seat,...pairs(r).flatMap(l=>[l.name,l.skill])].join(' ').toLowerCase().includes(q)))return false
      if(k==='skill'&&!pairs(r).length||k==='attack'&&pairs(r).length)return false
      if(['buff','debuff'].includes(k)&&!pairs(r).some(l=>l.kind===k))return false
      if(!filter)return true
      if(['noExchange','unchanged','delayedOnly'].includes(filter))return pairs(r).some(l=>l[filter])
      const [a,b,d]=filter.split('/')
      return sign(r,a,b)===Number(d)
    })
    intro(p,masked)
    let index=Math.max(0,rows.findIndex(r=>r.id===selected))
    const show=()=>{
      const r=rows[index]
      selected=r?.id
      $('status').textContent=rows.length?`${index+1} / ${rows.length} 席`:'0 席'
      $('prev').disabled=index===0
      $('next').disabled=index+1>=rows.length
      $('list').value=r?.id||''
      $('detail').innerHTML=detail(r,masked)
    }
    $('list').innerHTML=rows.map(r=>`<option value="${h(r.id)}">图 ${r.i} · 席 ${r.seat}　${kind(r)}${masked?'':'　'+arms.map(k=>r[k].win?'胜':'负').join(' / ')}</option>`).join('')
    $('list').onchange=()=>{index=$('list').selectedIndex;show()}
    $('prev').onclick=()=>{index--;show()}
    $('next').onclick=()=>{index++;show()}
    show()
  }
  for(const id of ['group','players','kind','flip','mask'])$(id).onchange=refresh
  $('query').oninput=refresh
  refresh()
}

export function render(data){
  const json=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>雾河 · 增益实战</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f1ea;color:#1a3536;font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}main{max-width:1040px;margin:auto;padding:26px 20px 48px}
h1,h2,h3,p{margin:0}h1{font-size:29px;letter-spacing:.04em}h2{font-size:22px}h2 span{font-size:16px;color:#526b6b}
h3{margin-top:14px;font-size:16px}p{color:#496263;margin:6px 0 10px}header,nav,.compare{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
header{justify-content:space-between}#scores,.twins,.filters{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#scores>div{padding:12px 16px;border-radius:9px;background:#153d41;color:#e4f1ed;font-size:14px}
#scores>div:last-child{background:#126155}small{display:block;font-size:21px;font-weight:700;color:#ffdf92}
.filters{grid-template-columns:1.15fr .7fr 1fr 1.7fr;margin:16px 0 8px}
select,button,input{font:inherit;color:inherit;min-width:0;max-width:100%;background:#fffdf9;border:1px solid #a9bdb8;padding:7px 10px;border-radius:7px}
button,select,summary,label{cursor:pointer}button{background:#164a49;color:white;border:none}button:disabled{opacity:.5}input[type=checkbox]{accent-color:#126155}
#list{flex:1}#detail,footer{background:white;border-radius:11px;margin:14px 0;padding:20px;box-shadow:0 2px 4px #182b240b}
.twins{grid-template-columns:repeat(2,1fr)}.twins>div,.cast{background:#f4f6f3;border-radius:7px;padding:12px 15px}
.twins>div:last-child{background:#e6f3ef}.twins h3,.cast h3{margin:0 0 5px}.cast{margin-top:8px}
table{border-collapse:collapse;width:100%}th,td{padding:6px 9px;text-align:right;border-bottom:1px solid #dfe8e3}th{color:#536967;font-size:14px}td:first-child,th:first-child{text-align:left}
.win,.compare strong{color:#076354}.loss{color:#b34128}em{font-style:normal;font-size:14px;color:#8b4d0e;background:#fff2db;border-radius:5px;padding:3px 6px}
details{margin-top:10px}summary{font-weight:600;color:#13695e}code{overflow-wrap:anywhere;font-size:13px}footer{font-size:14px}
@media(max-width:760px){main{padding:12px}#detail,footer{padding:12px}.filters{grid-template-columns:repeat(2,minmax(0,1fr))}.twins,#scores{grid-template-columns:1fr}#scores>div{padding:8px 12px}small{display:inline;margin:0 8px;font-size:16px}#list{flex-basis:100%}td,th{font-size:13px;padding:5px 2px}body{font-size:14px}h2 span{display:block}}
</style></head><body>
<main><header><h1>雾河 · 增益实战</h1>
<select id="group" aria-label="样本组"><option value="train">训练组 · 全部候选</option><option value="test">留出组 · 仅原败局</option></select>
<label><input id="mask" type="checkbox"> 只看当时局面</label></header>
<p id="pool"></p><div id="scores"></div><p id="scope"></p>
<div class="filters">
<input id="query" type="search" placeholder="图号、图/席或技能" aria-label="搜索地图或技能">
<select id="players" aria-label="人数"><option value="">全部人数</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select>
<select id="kind" aria-label="招式"><option value="">全部招式</option><option value="skill">涉及状态</option><option value="buff">涉及增益</option><option value="debuff">涉及减益</option><option value="attack">仅普攻</option></select>
<select id="flip" aria-label="筛选复盘结果"><option value="">全部结果</option>
<option value="matrix/original/1">改招比原局翻胜</option><option value="matrix/original/-1">改招比原局翻败</option>
<option value="matrix/reset/1">改招比重排翻胜</option><option value="matrix/reset/-1">改招比重排翻败</option>
<option value="reset/original/1">只重排就翻胜</option><option value="reset/original/-1">只重排就翻败</option>
<option value="noExchange">无相关交锋</option><option value="unchanged">交锋期望不变</option><option value="delayedOnly">仅后续回合起效</option>
</select></div>
<nav aria-label="切换同源对局"><select id="list" aria-label="图和席位，顺序为原局、重排、改招"></select>
<span id="status" aria-live="polite"></span><button id="prev">上一席</button><button id="next">下一席</button></nav>
<article id="detail"></article>
<footer><strong>怎样读这份复盘</strong>
<p>上方总数始终对应整组。每个图与席位只取首个候选点，三条路径共用此前指令。图和席从 0 起，步数从 1 起，结局顺序为原局、重排、改招。超时按引擎判定。留出样本也来自训练搜索。这里强制执行分支，不能据此推算上线模型或独立验收胜率。</p>
<p>重排和改招各自追踪本步新增的状态，原局没有单独的状态追踪。同一席可计两次施法，同图轮换席位也相关。每次相关普攻连反击只计一次，略过第三方之间的交锋。无相关交锋表示这段持续期内没有计入的普攻，不能据此断言整局没有攻击或状态无用。</p>
<p>归因固定实战里当次出手、生命和其余效果，比较保留与移除该状态时的期望净伤。净增等于我方增伤加减伤。前后回合相加仅描述这条路径，无法解释因状态而改变的后续决策或证明胜负因果。终局与状态追踪只供事后复核，不作为当步输入。</p>
<details><summary>来源及校验</summary>
<p>duel-book 首个提议、duel-games 终局、duel-follow 持续期记录。可运行 <code>node scripts/mistvale-evolution-duel-report.mjs --verify</code> 校验报告。</p>
<div id="refs"></div></details></footer></main>
<script>(${explore.toString()})(${json})</script></body></html>
`
}

export function report({verify=false}={}){
  const data={train:panel('train'),test:panel('test')}
  const html=render(data)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html),'Changed duel report')
  return {file,digest:digest(html),counts:Object.values(data).map(p=>[p.group,p.cases.length])}
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  console.log(JSON.stringify(report(values)))
}
