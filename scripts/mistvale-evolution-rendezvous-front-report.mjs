// Retrospective UI for the sealed dev-11 records. Never run an engine or
// train or select a model here. Keep observation and reveal data separate.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {outcomes} from './mistvale-evolution-rendezvous-outcomes.mjs'
import {dir,teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {stats} from './mistvale-evolution-rendezvous-forecast.mjs'
import {nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {clusters} from './mistvale-evolution-rendezvous-clusters.mjs'
import {render as baseTemplate,distance,compare} from './mistvale-evolution-rendezvous-report.mjs'

const file=fileURLToPath(new URL('../training/mistvale/evolution/encounters/主力遭遇预测.html',import.meta.url))
const group='dev-11',folder=join(dir,group)
const names={home:'我方主堡附近',away:'对方主堡附近',hold:'我方前锋固守',push:'对方前锋固守',
  balance:'按速度相向',flank:'向我方领主',siege:'向对方领主',track:'按最近动向',lane:'按地形绕行'}
const size=(list,get)=>new Set(list.map(get)).size

// A prediction may land in the fog. Never fill in the tile from the label.
export function snapshot(s,raw){
  function point({x,y}){
    assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<s.w&&y<s.h)
    return {x,y}
  }
  function model({zones,chance}){
    assert.ok(zones.length>0&&zones.length<=3)
    return {chance,zones:zones.map(({side,kind,own,foe,step,init,score})=>{
      assert.ok([chance,init,score].every(p=>Number.isFinite(p)&&p>=0&&p<=1))
      assert.ok(Number.isInteger(step)&&step>=1&&step<=5&&Number.isInteger(side)&&side>0&&side<s.players)
      assert.ok(Object.hasOwn(names,kind))
      return {side,kind:names[kind],own:point(own),foe:point(foe),step,init,score}
    })}
  }
  const {round,players,fog,w,h,tiles}=s
  assert.ok(tiles.length===h&&tiles.every(t=>t.length===w))
  const units=s.units.map(u=>{
    const {x,y}=point(u)
    assert.ok(tiles[y][x]!=='?'&&[u.id,u.hp,u.side,u.reach,u.maxHp].every(Number.isFinite))
    return [x,y,u.id,u.side,u.role,u.hp,u.maxHp,u.reach]
  })
  const {id,seat,i,offset}=raw
  assert.deepEqual([id,raw.round,raw.players,raw.fog],[i+'/'+seat,round,players,fog])
  return {id,i,seat,offset,round,players,fog,w,h,tiles,units,
    models:[model(raw.previous),model(raw.prediction)]}
}

export function archive(){
  const observed=frames(group),labeled=outcomes(observed)
  const all=packed(join(labeled.dir,'events.json.gz'))
  const rows=packed(join(folder,'rows.json.gz')),raw=packed(join(folder,'predictions.json.gz'))
  const summary=read(join(folder,'summary.json'))
  assert.equal(digest(all),labeled.seal.events)
  assert.equal(raw.length,observed.seal.frames)
  const before={model:teamModel().seal.model,source:digest(observed.seal),data:digest(raw)}
  assert.deepEqual(before,read(join(folder,'predictions.json')))
  assert.deepEqual(summary,{before,truth:labeled.seal,data:digest(rows),team:stats(rows),
    prior:stats(rows.map(r=>({...r,prediction:r.previous})))})
  const cases=[],truth=[]
  let ix=0,j=0,withTeam=0
  for(const [n,r] of observed.rows.entries()){
    const events=all[n],{seat,id}=r,labels=labeled.set[n]
    assert.equal(labels.id,id)
    const {opening}=clusters(events,seat,true)
    const members=opening?events.filter(e=>opening.offsets.includes(e.offset)):[]
    const center=members.find(e=>e.offset===opening.center.offset)
    if(opening){
      assert.ok(center)
      withTeam++
    }
    for(const [k,{offset,observation:s}] of r.frames.entries()){
      const plan=raw[ix++]
      assert.deepEqual([id,offset,s.round,s.players,seat],[plan.id,plan.offset,plan.round,plan.players,plan.seat])
      if(k>=labels.decisions.length)continue
      const {actual:first}=labels.decisions[k]
      const actual=center?nextClash([center],seat,offset,s.round):null
      assert.deepEqual(rows[j++],{...plan,first,actual})
      if(!actual||actual.step<3)continue
      assert.ok(first&&first.step<=actual.step)
      const list=members.map(e=>nextClash([e],seat,offset,s.round,7))
      assert.ok(list.every(e=>e&&e.other===actual.other))
      assert.deepEqual([size(list,e=>e.own.id),size(list,e=>e.foe.id)],[opening.own,opening.foe])
      cases.push(snapshot(s,plan))
      truth.push({first,actual,list})
    }
  }
  assert.equal(j,rows.length)
  assert.equal(ix,raw.length)
  assert.equal(cases.length,summary.team.early.count)
  const hits=[summary.prior,summary.team].map((t,k)=>{
    const first=cases.map((f,j)=>f.models[k].zones.map(z=>compare(z,truth[j].actual,f.seat,f.players)))
    const top=first.filter(a=>a[0].hit).length,three=first.filter(a=>a.some(e=>e.hit)).length
    assert.deepEqual([top,three],[t.early.top.hits,t.early.any])
    return {top,three}
  })
  return {cases,truth,hits,total:observed.rows.length,withTeam,all:rows.length,
    refs:{frames:before.source,forecasts:before.data,events:labeled.seal.events,rows:summary.data}}
}

function view(data){
  'use strict'
  const $=id=>document.getElementById(id)
  const xy=p=>`(${p.x},${p.y})`
  const pct=v=>(v*100).toFixed(1)+'%'
  const arrow=e=>e.initiated?'→':'←'
  const short=e=>`<b class="blue">我 #${e.own.id} ${xy(e.own)}</b> ${arrow(e)} <b class="red">敌席 ${e.other} #${e.foe.id} ${xy(e.foe)}</b>`
  const when=e=>`第 ${e.step} 步 · 第 ${e.round} 回合 · 第 ${e.offset+1} 条指令`
  const stepLabel=e=>`${e.initiated?'我方':'敌方'}${e.kind==='skill'?'技能':'普攻'}先手`
  const options=f=>f.models.map(m=>m.zones[0])
  const apart=f=>{
    const [a,b]=options(f)
    return Math.max(distance(a.own,b.own),distance(a.foe,b.foe))
  }
  const mismatch=f=>options(f)[0].side!==options(f)[1].side
  const cases=data.cases,show=$('reveal')
  let visible=[],index=cases.findIndex(f=>apart(f)>=7),choice=[0,0],pick=-1
  const selected=()=>cases[index]
  const result=(i,k)=>cases[i].models[k].zones.map(z=>compare(z,data.truth[i].actual,cases[i].seat,cases[i].players))
  function line(e,mode){
    const pin=p=>[48+72*p.x,42+84*p.y+42*(p.x&1)]
    const a=pin(e.own),b=pin(e.foe)
    const path=`M${a}L${b}`,first=mode==='first',member=mode==='member'
    const color=member?'#7f20ad':first?'#595366':'#1b2427'
    const symbols=[a,b].map((p,j)=>{
      const shape=first?'M-39 -39H39V39H-39Z':member?'M-24 0H24M0 -24V24':'M0 -56L56 0L0 56L-56 0Z'
      const tone=member?color:j?'#a8360a':'#004784'
      return `<g transform="translate(${p})" fill="none"><path d="${shape}" stroke="white" stroke-width="17"/><path d="${shape}" stroke="${tone}" stroke-width="10"/></g>`
    }).join('')
    return `<path d="${path}" stroke="white" stroke-width="16"/><path d="${path}" stroke="${color}" stroke-width="8"/>${symbols}`
  }
  function markers(){
    if(!show.checked)return ''
    const t=data.truth[index]
    return ($('initial').checked?line(t.first,'first'):'')+line(t.actual,'main')+
      (pick>=0?line(t.list[pick],'member'):'')
  }
  function paint(k){
    const f=selected(),m=f.models[k],z=m.zones[choice[k]]
    const b=atlas({...f,tiles:f.tiles.map((_,i)=>i),zones:m.zones},f.tiles,choice[k],$('all').checked?3:0)
    const svg=$('map'+k)
    svg.setAttribute('viewBox',b.view)
    $('land'+k).innerHTML=b.cells
    $('zones'+k).innerHTML=$('zonesOn').checked?b.forecast:''
    $('truth'+k).innerHTML=markers()
    const info=e=>{
      const cell=e.target.closest('[data-cell]')
      if(cell)$('tile').textContent=b.terrainText[+cell.dataset.cell]
    }
    svg.onclick=svg.onpointermove=info
    $('clock'+k).innerHTML=`<b>${pct(m.chance)}</b> 窗口内${k?'主力遭遇':'首次交锋'}　·　第 ${z.step} 步　·　我先手 ${pct(z.init)}`
    $('choices'+k).innerHTML=m.zones.map((p,j)=>{
      const test=show.checked?result(index,k)[j]:null
      const note=test?`<small>${test.hit?'命中':test.right?'超出范围':'对手不符'} · 我偏 ${test.own} 格 · 敌偏 ${test.foe} 格</small>`:''
      return `<button data-choice="${j}" aria-pressed="${choice[k]===j}"><span><b>${j+1}　${p.kind}</b>　${pct(p.score)}</span>
        <span><b class="blue">我 ${xy(p.own)}</b>　<b class="red">敌席 ${(f.seat+p.side)%f.players} ${xy(p.foe)}</b></span>${note}</button>`
    }).join('')
    for(const button of $('choices'+k).children)button.onclick=()=>{choice[k]=+button.dataset.choice;paint(k)}
    const err=show.checked?result(index,k)[choice[k]]:null
    $('badge'+k).textContent=err?`${err.hit?'命中主簇':err.right?'偏离主簇':'对手不符'} · 最大 ${err.error} 格`:'候选 '+(choice[k]+1)
  }
  function evidence(){
    const box=$('events')
    box.hidden=!show.checked
    box.textContent=''
    if(!show.checked)return
    const {first,actual,list}=data.truth[index]
    const ids=k=>[...new Set(list.map(t=>t[k].id))].map(i=>'#'+i).join('、')
    const member=list.some(t=>t.offset===first.offset)
    const note=member?'首击在主簇内':first.other===actual.other?'同一对手，首击在主簇外':'首击和主簇面对不同阵营'
    const block=(e,name)=>`<div><h3>${name} · ${stepLabel(e)}</h3><p>${short(e)}</p><small>${when(e)}</small></div>`
    box.innerHTML=`<div class="grid">${block(first,'□ 首次交锋')}${block(actual,'◇ 主簇代表交锋')}</div>
      <p><b>${note}</b>　主簇共 ${list.length} 次交锋，涉及我方 ${ids('own')} 和敌方 ${ids('foe')}。</p>
      <div class="scroll"><table><thead><tr><th>标在图上</th><th>步 / 回合</th><th>先手</th><th>我方 ↔ 敌方</th><th>全局指令</th></tr></thead>
      <tbody>${list.map((e,j)=>`<tr><td><button data-pick="${j}" aria-pressed="${pick===j}">${e.offset===actual.offset?'代表交锋':'交锋 '+(j+1)}</button></td><td>${e.step} / ${e.round}${e.step>5?' · 窗口外':''}</td>
      <td>${stepLabel(e)}</td><td>${short(e)}</td><td>${e.offset+1}</td></tr>`).join('')}</tbody></table></div>
      <small>点表内交锋，用紫色十字查看该次两端。再点一次取消。第 6、7 步只能作为事后划簇证据。</small>`
    for(const b of box.querySelectorAll('[data-pick]'))b.onclick=()=>{
      pick=pick===+b.dataset.pick?-1:+b.dataset.pick
      for(const t of box.querySelectorAll('[data-pick]'))t.setAttribute('aria-pressed',String(pick===+t.dataset.pick))
      for(const k of [0,1])$('truth'+k).innerHTML=markers()
    }
  }
  function summary(){
    const n=visible.length
    $('meta').textContent=`${new Set(visible.map(i=>cases[i].i)).size} 图　${new Set(visible.map(i=>cases[i].id)).size} 席　${n} 帧`
    $('rates').textContent=''
    $('rates').hidden=!show.checked||!n
    if(!show.checked||!n)return
    const pairs=visible.map(i=>[0,1].map(k=>result(i,k)))
    const sums=[0,1].map(k=>{
      const a=pairs.filter(x=>x[k][0].hit).length,b=pairs.filter(x=>x[k].some(e=>e.hit)).length
      return `<div><b>${k?'主力模型':'首击模型'}</b>　首选 ${a}/${n}（${pct(a/n)}）　前三任一 ${b}/${n}（${pct(b/n)}）</div>`
    })
    const gained=pairs.filter(p=>p[1][0].hit&&!p[0][0].hit).length
    const lost=pairs.filter(p=>!p[1][0].hit&&p[0][0].hit).length
    $('rates').innerHTML=`<div class="grid">${sums.join('')}</div>
      <small>当前筛选 · 两版均以主簇为准。主力模型首选新增 ${gained} 帧，回退 ${lost} 帧。${visible.filter(i=>data.truth[i].list.some(e=>e.step>5)).length} 帧含窗口外划簇证据。</small>`
  }
  function draw(reset=true){
    const f=selected(),n=visible.indexOf(index)
    $('prev').disabled=n<=0
    $('next').disabled=n<0||n+1>=visible.length
    $('index').textContent=f?`${n+1} / ${visible.length}`:'无匹配局面'
    $('viewer').hidden=!f
    if(!f){
      for(const id of ['events','truth0','truth1','choices0','choices1'])$(id).textContent=''
      return
    }
    if(reset){choice=[0,0];pick=-1}
    $('frame').value=index
    $('header').textContent=`图 ${f.i} · 席 ${f.seat}　｜　第 ${f.round} 回合开始　｜　${f.players} 方 · ${f.fog?'有雾':'明图'}`
    $('difference').textContent=`两版首选 · ${mismatch(f)?'预测对手不同':'预测对手相同'}，最大端点差 ${apart(f)} 格`
    $('tile').textContent='指向或轻触地格，查看观测时的地形与单位。'
    $('actualLegend').hidden=!show.checked
    for(const k of [0,1])paint(k)
    evidence()
  }
  function filter(keep=false){
    const q=$('q').value.trim(),players=+$('players').value,fog=$('fog').value
    for(const id of ['lead','opinion']){
      $(id).disabled=!show.checked
      if(!show.checked)$(id).value=''
    }
    const lead=+$('lead').value,opinion=$('opinion').value
    visible=[]
    for(const [i,f] of cases.entries()){
      if(q&&!f.id.includes(q)||players&&players!==f.players||fog&&+fog!==f.fog)continue
      if($('category').value==='far'&&apart(f)<7||$('category').value==='rival'&&!mismatch(f))continue
      if(show.checked){
        const t=data.truth[i]
        if(lead&&t.actual.step!==lead)continue
        const a=result(i,0)[0].hit,b=result(i,1)[0].hit
        if(opinion==='gained'&&(!b||a)||opinion==='lost'&&(!a||b)||opinion==='both'&&!(a&&b)||
          opinion==='neither'&&(a||b)||opinion==='outside'&&t.list.some(x=>x.offset===t.first.offset))continue
      }
      visible.push(i)
    }
    if(!visible.includes(index)){index=visible[0]??-1;keep=false}
    $('frame').innerHTML=visible.map(i=>`<option value="${i}">图 ${cases[i].i} · 席 ${cases[i].seat} · 第 ${cases[i].round} 回合</option>`).join('')
    summary()
    draw(!keep)
  }
  show.onchange=()=>{
    $('revealLabel').textContent=show.checked?'隐藏实战':'揭晓实战'
    pick=-1
    filter(true)
  }
  $('q').oninput=()=>filter()
  for(const k of ['players','fog','category','opinion','lead'])$(k).onchange=()=>filter()
  for(const k of ['all','zonesOn','initial'])$(k).onchange=()=>draw(false)
  $('frame').onchange=()=>{index=+$('frame').value;draw()}
  $('prev').onclick=()=>{index=visible[visible.indexOf(index)-1];draw()}
  $('next').onclick=()=>{index=visible[visible.indexOf(index)+1];draw()}
  const windows=[0,1].map(i=>$('canvas'+i))
  for(const [k,t] of windows.entries())t.onscroll=()=>{
    const b=windows[1-k]
    if(b.scrollLeft!==t.scrollLeft)b.scrollLeft=t.scrollLeft
    if(b.scrollTop!==t.scrollTop)b.scrollTop=t.scrollTop
  }
  $('zoom').onchange=()=>{
    for(const k of [0,1]){
      const el=$('map'+k)
      el.style.width=el.style.height=$('zoom').value+'%'
      windows[k].scrollLeft=(windows[k].scrollWidth-windows[k].clientWidth)/2
      windows[k].scrollTop=(windows[k].scrollHeight-windows[k].clientHeight)/2
    }
  }
  $('refs').innerHTML=Object.entries(data.refs).map(([k,v])=>`<div>${k} <code>${v}</code></div>`).join('')
  $('cohort').textContent=`第 11 批开发图 · ${data.total} 席中 ${data.withTeam} 席形成主簇，${data.all} 个首击前观察中 ${data.cases.length} 帧符合条件。`
  filter()
}

const template=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>雾河 · 主力遭遇预测</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#eff2ee;color:#173d41;font:15px/1.5 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1490px;margin:auto;padding:18px 26px}h1,h2,h3,p{margin:0}h1{font-size:27px;letter-spacing:.03em}
h2{font-size:19px}h3{font-size:16px}p,small,#tile{color:#496466}p{margin:6px 0}small{display:block;font-size:13px}
nav,header,.row,.options,.top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header,.row,.top{justify-content:space-between}
nav{margin:9px 0}button,select,input{font:inherit;color:inherit;min-width:0;max-width:100%;border:1px solid #abc3bb;background:white;border-radius:8px;padding:6px 10px}
button,select,label,summary{cursor:pointer}button{background:#164d50;color:#fff;border-color:transparent}button:disabled,select:disabled{opacity:.55}
input{accent-color:#197667}#unlock{background:#123f45;color:white;border-radius:10px;font-weight:700;padding:10px 24px;box-shadow:0 3px 5px #22483b13}#unlock:has(:checked){background:#855927}
#q{width:135px}#frame{flex:1}#meta{margin-left:auto}#viewer>.row{margin:12px 0}#difference{color:#205959}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}article,#events,#rates,footer{background:#fff;border-radius:12px;padding:12px;box-shadow:0 2px 12px #19353109}
article{padding:0;overflow:hidden}.top{background:#33475c;color:white;padding:10px 14px}.front .top{background:#0e6059}.top b{color:#ffe09d}
.clock{color:#345353;font-size:14px;padding:7px 12px}.clock b{font-size:18px}
.canvas{background:#e4ebe7;height:clamp(330px,min(40vw,56vh),660px);overflow:auto}svg{display:block;width:100%;height:100%}
svg text{text-anchor:middle;font-weight:700}svg>g:not(:first-child){pointer-events:none}svg g[data-cell]:hover polygon{stroke:#132f39;stroke-width:5}
.choices{padding:8px}.choices button{background:#f4f7f5;color:#153538;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;width:100%;text-align:left;margin:3px 0;border:2px solid transparent;font-size:14px;gap:4px}
.choices button[aria-pressed=true]{background:#e5f4ec;border-color:#157369}.choices button:hover{border-color:#7ca79a}.choices small{flex-basis:100%}
.blue{color:#0c4f87}.red{color:#ac3c18}#tile{font-size:14px;padding:8px}
#rates{color:white;background:#214a48;margin:10px 0}#rates small{color:#f6e5b6;margin-top:4px}
#events{margin:12px 0}#events>.grid>div{padding:10px 12px;background:#f4f5f2;border-radius:8px}#events>.grid>div+div{background:#fff1d9}
.scroll{overflow:auto;max-height:330px;margin-bottom:8px}table{width:100%;border-collapse:collapse}th,td{padding:5px 8px;text-align:left;white-space:nowrap;border-bottom:1px solid #dae4df}
th{position:sticky;top:0;background:white}td button{font-size:14px;padding:3px 8px}td button[aria-pressed=true]{background:#74248d}
footer{font-size:14px;margin:12px 0}summary{font-weight:700}code{overflow-wrap:anywhere;font-size:12px}
@media(max-width:970px){main{padding:12px}#meta{margin-left:0}.grid{gap:8px}.choices button span{display:block}#unlock{padding:8px 12px}}
@media(max-width:750px){.grid{grid-template-columns:1fr}.canvas{height:clamp(300px,91vw,540px)}main{padding:9px}h1{font-size:23px}body{font-size:14px}#unlock{font-size:13px}#q{flex:1;min-width:96px}input,button,select{padding:5px 7px}nav{gap:5px}#frame{flex-basis:65%}.clock{font-size:13px}.top h2{font-size:17px}.choices button{font-size:13px}}
</style></head><body><main>
<header><div><h1>雾河 · 主力遭遇预测</h1><p id="cohort"></p></div>
<label id="unlock"><input id="reveal" type="checkbox"> <span id="revealLabel">揭晓实战</span></label></header>
<nav aria-label="筛选观察"><input type="search" id="q" placeholder="图号或图号/席位" aria-label="搜索图号或席位">
<select id="players" aria-label="人数"><option value="">全部人数</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select>
<select id="fog" aria-label="迷雾"><option value="">全部视野</option><option value="1">有雾</option><option value="0">明图</option></select>
<select id="category" aria-label="模型分歧"><option value="">全部预测</option><option value="far">首选相差至少 7 格</option><option value="rival">预测对手不同</option></select>
<select id="lead" aria-label="实战提前量" disabled><option value="">实际提前量</option><option value="3">第 3 步</option><option value="4">第 4 步</option><option value="5">第 5 步</option></select>
<select id="opinion" aria-label="按真实命中筛选" disabled><option value="">实战对照</option><option value="gained">主力首选新增命中</option><option value="lost">主力首选回退</option><option value="both">双方首选都命中</option><option value="neither">双方首选都未中</option><option value="outside">首击未进主簇</option></select>
<b id="meta"></b></nav>
<section id="rates" hidden></section>
<nav aria-label="观察帧"><select id="frame" aria-label="局面与观察回合"></select><span id="index"></span><button id="prev">上一帧</button><button id="next">下一帧</button></nav>
<section id="viewer"><div class="row"><h3 id="header"></h3><span id="difference"></span>
<div class="options"><label><input id="zonesOn" type="checkbox" checked> 预测区</label><label><input id="all" type="checkbox"> 叠加前三组</label>
<select id="zoom" aria-label="同步缩放"><option value="100">全图</option><option value="175">1.75 倍</option><option value="250">2.5 倍</option></select></div></div>
<div class="grid"><article class="first"><div class="top"><h2>首击模型 · 预判第一次交锋</h2><b id="badge0"></b></div>
<div class="clock" id="clock0"></div><div class="canvas" id="canvas0"><svg id="map0" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="首击模型的候选区域">
<g id="land0"></g><g id="zones0"></g><g id="truth0"></g></svg></div><div class="choices" id="choices0"></div></article>
<article class="front"><div class="top"><h2>主力模型 · 预判主簇代表交锋</h2><b id="badge1"></b></div>
<div class="clock" id="clock1"></div><div class="canvas" id="canvas1"><svg id="map1" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="主力模型的候选区域">
<g id="land1"></g><g id="zones1"></g><g id="truth1"></g></svg></div><div class="choices" id="choices1"></div></article></div>
<div id="tile"></div>
<div class="row"><span><b class="blue">蓝 · 我方</b>　<b class="red">橙 · 敌方</b>　汉字为当时可见单位。选候选行查看对应两端及各自 3 格范围。</span></div>
<div id="actualLegend" hidden><label><input type="checkbox" id="initial" checked> □ 首次交锋</label>　◇ 主簇代表交锋　·　只更新实战标记，深色未知区始终保留。</div>
<div id="events" hidden></div></section>
<footer><h3>两种预测，共用同一个主簇目标</h3>
<p>首击模型预判本席与其他玩家第一次交锋。主力模型预判早期主簇的代表交锋。两版的窗口概率分别针对上述事件。候选百分比是该事件发生时的估计命中概率。模型排序还考虑距离，候选区域可能重叠。</p>
<p>揭晓后两版统一按主簇代表交锋计分。对手正确、我敌两端的六角格误差都不超过 3 格才算命中。顶部统计按原始排名计算，点选其他候选不改变统计，不按预测概率筛除样本。</p>
<p>一步从本席回合开始至下一次本席回合前。首击所在步及接下来两步内，枚举实际攻击作为中心。只收同一对手、我敌端点各距中心不超过 3 格的攻击，并要求双方各至少 2 名不同单位参与。未命中也计入，攻击技能只计主目标。</p>
<p>主簇优先选择人数较少的一侧参与人数最多的区域，同分再比较双方总人数、交锋次数、紧密度和时间先后。选定中心的真实攻击代表主簇。判定命中还须对手阵营正确。前三任一命中每帧只算一次。</p>
<p>样本限第 11 批开发图中首击前、对代表交锋提前 3～5 步的已存预测。同一席位可能有多帧，同图多席也不独立。默认示例按两版首选最大偏差至少 7 格的首帧选取。实战位置只在揭晓后显示，离线文件内含完整复核数据。</p>
<details><summary>复核来源</summary><code>node scripts/mistvale-evolution-rendezvous-front-report.mjs --verify</code><div id="refs"></div></details></footer></main>`

// Reuse the rendering-only helper embedded in the first viewer. Rendering
// its empty shell does not load observations or forecasts from any batch.
export function render(data){
  const source=baseTemplate({})
  const start=source.indexOf('function atlas('),end=source.indexOf('function contactOverlay(')
  assert.ok(start>0&&end>start&&start===source.lastIndexOf('function atlas('))
  const payload=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
  return template+'\n<script>\n'+[distance,compare,source.slice(start,end),view].join('\n')+'\nview('+payload+')\n</script></body></html>\n'
}

export function report({verify=false}={}){
  const data=archive(),html=render(data)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html),'Changed front viewer')
  return {file,hash:digest(html),frames:data.cases.length,seats:size(data.cases,f=>f.id),hits:data.hits}
}
if(import.meta.main)console.log(JSON.stringify(report(parseArgs({options:{verify:{type:'boolean'}}}).values)))
