// Offline viewer. No engine, search, trace replay or map generator runs here.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'

const depths={one:1,three:3,five:5}
const cell=p=>[p.x,p.y,p.z??0].join('/')
const same=(a,b)=>a.kind===b.kind&&a.id===b.id&&cell(a)===cell(b)

// The search records turn endpoints, not the intervening hexes. Do
// not infer a route through unseen terrain or infer an attack target.
export function prepare({rows,summary,plan},group='hard'){
  assert.ok(['hard','test'].includes(group))
  assert.equal(plan.group,group)
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.plan,digest(plan))
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  assert.deepEqual(rows.map(r=>[r.id,r.original.hash]),plan.tasks)
  rows.forEach((r,j)=>assert.equal(r.j,j))
  const cohort=rows.filter(r=>r.proposal)
  const cases=cohort.map(({id,j,players,seat,original,proposal,results})=>{
    const {board,point,trees}=proposal
    const {w,h,tiles,units}=board,{round,offset,options}=point
    assert.ok(tiles.length===h&&tiles.every(r=>typeof r==='string'&&r.length===w))
    const known=p=>{
      assert.ok(p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<w&&p.y>=0&&p.y<h&&
        tiles[p.y][p.x]!=='?','Off-board or unknown position')
    }
    const byId=new Map(units.map(u=>[u.id,u]))
    assert.equal(byId.size,units.length)
    units.forEach(known)
    assert.deepEqual(options.reset,[point.original])
    assert.equal(point.original.kind,'move')
    const tried=new Map()
    for(const k of ['reset',...Object.keys(depths)]){
      assert.equal(options[k].length,1)
      const a=options[k][0],r=results[k]
      assert.ok(typeof r?.win==='boolean'&&typeof r.hash==='string')
      assert.ok(a.kind==='move'&&a.id===point.original.id)
      known(a)
      if(tried.has(cell(a)))assert.equal(r.hash,tried.get(cell(a)),'Changed identical continuation')
      tried.set(cell(a),r.hash)
      if(k==='reset')continue
      const {depth,ranks,focus}=trees[k]
      assert.equal(depth,depths[k])
      assert.deepEqual(ranks.map(r=>cell(r.action)).sort(),trees.one.ranks.map(r=>cell(r.action)).sort())
      assert.equal(focus.id,a.id)
      assert.equal(byId.get(focus.id)?.side,0)
      assert.ok(byId.get(focus.enemy)?.side)
      const base=ranks.filter(r=>r.original)
      assert.equal(base.length,1)
      assert.ok(same(base[0].action,point.original))
      assert.ok(same(ranks.find(r=>!r.original).action,a),'Did not play top alternate')
      assert.equal(new Set(ranks.map(r=>cell(r.action))).size,ranks.length)
      for(const [index,r] of ranks.entries()){
        assert.ok(Number.isFinite(r.value)&&(!index||ranks[index-1].value>=r.value))
        assert.ok(r.n>=1&&r.n<=depth&&r.line.length===2*r.n-(r.side===0?1:0))
        assert.equal(r.line.at(-1).side,r.side)
        let at=byId.get(focus.id),target=byId.get(focus.enemy),ally=byId.get(r.partner)
        known(at);known(target)
        if(r.partner!=null)known(ally)
        for(const [t,p] of r.line.entries()){
          assert.equal(p.side,t%2?byId.get(focus.enemy).side:0)
          assert.equal(p.round,round+(t>>1))
          known(p.unit)
          if(p.side)target=p.unit
          else{
            at=p.unit
            ally=p.ally
            if(r.partner!=null)known(ally)
          }
        }
        assert.ok(cell(r.line[0].unit)===cell(r.action)&&cell(at)===cell(r.at)&&cell(target)===cell(r.target))
        if(r.partner!=null)assert.equal(cell(ally),cell(r.ally))
      }
    }
    return {id,j,players,seat,original,board:{w,h,tiles,units},round,offset,orders:options,trees,results}
  })
  const count=f=>cases.filter(f).length
  const stats=Object.fromEntries(['reset',...Object.keys(depths)].map(k=>[k,{
    wins:count(r=>r.results[k].win),gained:count(r=>r.results[k].win&&!r.results.reset.win),
    lost:count(r=>!r.results[k].win&&r.results.reset.win)}]))
  const distinct=cases.map(r=>new Set(Object.keys(depths).map(k=>cell(r.orders[k][0]))).size)
  return {group,all:rows.length,cases,stats,baseline:count(r=>r.original.win),
    changed:distinct.filter(n=>n>1).length,unique:distinct.reduce((s,n)=>s+n,0),
    refs:{plan:digest(plan),rows:digest(rows),summary:digest(summary)}}
}

function contactView(data){
  'use strict'
  const $=id=>document.getElementById(id)
  const h=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const xy=p=>p?`(${p.x},${p.y})`:'—'
  const label={original:'原局',reset:'原步重排',one:'深度 1',three:'深度 3',five:'深度 5'}
  const roles={lord:'主将',line:'前排',armor:'重甲',blade:'近战',rider:'骑兵',wing:'飞行',bow:'远射',spell:'法术',mend:'治疗'}
  const codes={'.':['草地','#e8e8cd'],r:['道路','#ebc898'],v:['村庄','#f6b067'],f:['森林','#8bb49c'],
    h:['山丘','#c8ac7c'],m:['险峰','#8d8683'],w:['水域','#90c4db'],b:['石桥','#b99e84'],
    c:['城墙','#a4abab'],k:['主堡','#ce9781'],'?':['未知','#29424c']}
  const steps=['one','three','five'],tests=['reset',...steps]
  const similar=(a,b)=>a.x===b.x&&a.y===b.y
  const fmt=n=>n.toFixed(2)
  const tested=(r,p)=>tests.filter(k=>similar(p,r.orders[k][0]))
  const win=o=>o.win?'胜':'负'
  const describe=o=>`<b class="${o.win?'green':'red'}">${win(o)}</b>${o.timeout?' · 超时':''}`
  const changed=r=>steps.some(k=>!similar(r.orders[k][0],r.orders.one[0]))
  const deepOnly=r=>!r.original.win&&!r.results.reset.win&&!r.results.one.win&&(r.results.three.win||r.results.five.win)
  const title=k=>k==='reset'?'重排':label[k]
  const color={a:'#006454',t:'#98421b',b:'#3d50ab'}
  const who={a:'我',t:'敌',b:'友'}
  let row,tree,candidate,visible=[],index=0
  const unit=id=>row.board.units.find(u=>u.id===id)
  const center=p=>[72*p.x,84*p.y+42*(p.x&1)]
  const tag=u=>`${h(u.name)} #${u.id}`
  const order=k=>row.orders[k][0]
  function summary(){
    const n=data.cases.length
    $('scope').textContent=`${data.group==='hard'?'历史难局':'训练留出'} · ${data.all} 个原局，${n} 个有可比走位。以下胜场只计这 ${n} 局，另 ${data.all-n} 局无提议。`
    $('wins').innerHTML=['original',...tests].map(k=>{
      const s=data.stats[k],value=s?s.wins:data.baseline
      return `<div>${label[k]}<strong>${value} 胜</strong><small>${steps.includes(k)?`比重排 +${s.gained} / −${s.lost}`:k==='reset'?'同落点重排':'原队列'}</small></div>`
    }).join('')
    $('sample').textContent=`深度改变首步的有 ${data.changed} 局。${3*n} 个深度选项在各局内去重后共 ${data.unique} 条改招。同局同落点只打一次。`
    $('refs').innerHTML=Object.entries(data.refs).map(([k,v])=>`<div>${k} <code>${h(v)}</code></div>`).join('')
  }
  // At frame zero the board is the public snapshot. Every subsequent
  // frame is projected, including the partner's first reposition.
  function projection(){
    const f=tree.focus,r=candidate
    const start={a:unit(f.id),t:unit(f.enemy),b:unit(r.partner)}
    const frames=[start]
    for(const p of r.line){
      const prev=frames.at(-1)
      frames.push(p.side?{...prev,t:p.unit}:{...prev,a:p.unit,b:p.ally})
    }
    return frames
  }
  function map(frames,step){
    const {board}=row,{w,h:height,tiles}=board
    const ids={a:tree.focus.id,t:tree.focus.enemy,b:candidate.partner}
    const keys=['a','t','b'].filter(k=>ids[k]!=null)
    const all=frames.flatMap(f=>keys.map(k=>f[k])).concat(tree.ranks.map(r=>r.action))
    const whole=$('whole').checked
    const bounds=(key,max)=>whole?[0,max-1]:[
      Math.max(0,Math.min(...all.map(p=>p[key]))-2),
      Math.min(max-1,Math.max(...all.map(p=>p[key]))+2)]
    let [x0,x1]=bounds('x',w),[y0,y1]=bounds('y',height)
    // Preserve absolute odd-column parity while expanding narrow views.
    const frame=$('frame'),el=$('map')
    if(!whole){
      const ratio=frame.clientWidth/Math.max(1,frame.clientHeight)
      const columns=Math.min(w,Math.floor(((y1-y0)*84+146)*ratio/72))
      if(columns>x1-x0+1){
        x0=Math.max(0,Math.min(w-columns,Math.floor((x1+x0-columns+1)/2)))
        x1=x0+columns-1
      }
    }
    const box=[72*x0-56,84*y0-52,72*(x1-x0)+112,84*(y1-y0)+146]
    const layer=[],marks=[],pieces=[],paths=[]
    const polygon='-48,0 -24,-42 24,-42 48,0 24,42 -24,42'
    const side=u=>u.side===0?'我方':'阵营 '+u.side
    const detail=u=>`${side(u)} · ${tag(u)} · ${roles[u.role]??h(u.role)} · 生命 ${u.hp} · 移力 ${u.mp}`
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const p={x,y},[name,fill]=codes[tiles[y][x]]??['其他','#dfdcd3']
      const u=board.units.find(t=>similar(p,t))
      const j=tree.ranks.findIndex(r=>similar(r.action,p))
      const picked=j>=0&&tree.ranks[j]===candidate
      const info=`${xy(p)} ${name}${u?' · 起点 '+detail(u):''}${j>=0?' · 候选 '+(j+1):''}`
      layer.push(`<g transform="translate(${center(p)})" data-info="${info}" ${j>=0?`data-rank="${j}"`:''}>
        <title>${info}</title><polygon points="${polygon}" fill="${fill}" stroke="#fff" stroke-width="2" stroke-opacity=".6"/>
        ${j<0?'':`<polygon points="${polygon}" fill="none" stroke="${picked?'#703304':'#9a7d48'}" stroke-width="${picked?6:3}" stroke-dasharray="${picked?'none':'6 4'}"/>
        <text x="-13" y="-15" fill="#542c0e" font-size="25" class="halo">${j+1}</text>`}</g>`)
      if(u&&!keys.some(k=>ids[k]===u.id)){
        pieces.push(`<g transform="translate(${center(u)})"><circle r="19" fill="${u.side?'#8d604f':'#3d7976'}" stroke="white" stroke-width="2"/>
          <text y="7" font-size="20" fill="white">${u.id}</text></g>`)
      }
    }
    for(const k of keys){
      const projected=frames.slice(0,step+1).map(f=>f[k])
      const line=projected.map(p=>center(p).join(',')).join(' ')
      const dash='stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="12 10" fill="none"'
      paths.push(`<polyline points="${line}" ${dash} stroke="white" stroke-width="12"/>
        <polyline points="${line}" ${dash} stroke="${color[k]}" stroke-width="7"/>`)
      for(let t=0;t<step;t++){
        if(similar(projected[t],projected[t+1]))continue
        marks.push(`<g transform="translate(${center(projected[t])})"><circle r="14" fill="white" stroke="${color[k]}" stroke-width="3"/>
          <text y="7" fill="${color[k]}" font-size="20">${t}</text></g>`)
      }
      const hit=candidate.contact&&step===frames.length-1
      pieces.push(`<g transform="translate(${center(projected.at(-1))})">
        ${hit?'<circle r="37" stroke="#faba38" stroke-width="7" fill="none"/>':''}
        <circle r="30" fill="${color[k]}" stroke="white" stroke-width="4"/>
        <text y="9" font-size="25" fill="white">${who[k]}</text></g>`)
    }
    const zoom=+$('zoom').value
    el.style.width=el.style.height=zoom*100+'%'
    el.setAttribute('viewBox',box.join(' '))
    el.innerHTML=layer.join('')+`<g pointer-events="none">${paths.join('')+marks.join('')+pieces.join('')}</g>`
    const cells=el.querySelectorAll('[data-info]')
    for(const cell of cells){
      cell.onpointerenter=()=>{$('info').textContent=cell.dataset.info}
      cell.onclick=()=>{
        if(cell.dataset.rank!=null)choose(+cell.dataset.rank)
        $('info').textContent=cell.dataset.info
      }
    }
    $('info').textContent='指向地格查看起始信息，点编号切换候选。'+(zoom>1?'放大后可滚动地图。':'')
    $('party').innerHTML=keys.map(k=>{
      const u=unit(ids[k])
      return `<li><b style="color:${color[k]}">${who[k]} · ${tag(u)}</b> ${xy(frames[step][k])}<small>${roles[u.role]??h(u.role)} · 起始生命 ${u.hp} · 移力 ${u.mp}</small></li>`
    }).join('')
  }
  function draw(){
    const r=candidate,frames=projection(),step=+$('step').value
    map(frames,step)
    $('back').disabled=step===0
    $('forward').disabled=step===r.line.length
    const p=r.line[step-1]
    $('caption').textContent=`${step} / ${r.line.length}　${step?`第 ${p.round} 回合 · ${p.side?'敌方应对':'我方协同'}`:'原始局面'}`
    $('path').innerHTML=frames.map((f,j)=>{
      const p=r.line[j-1],coord=k=>!f[k]?'—':j&&similar(f[k],frames[j-1][k])?'·':xy(f[k])
      return `<tr class="${step===j?'selected':''}"><td><button data-step="${j}">${j} · ${!p?'起始':p.side?'敌':'我'}</button></td>
        <td>${coord('a')}</td><td>${coord('b')}</td><td>${coord('t')}</td></tr>`
    }).join('')
    for(const b of $('path').querySelectorAll('button'))b.onclick=()=>{$('step').value=b.dataset.step;draw()}
  }
  function choose(j){
    const k=$('depth').value
    candidate=tree.ranks[j]
    $('candidate').value=j
    const r=candidate,{stats:s}=tree,alias=tested(row,r.action)
    const played=alias.length?row.results[alias[0]]:null
    $('forecast').innerHTML=`<b>预测 · ${r.contact?'出现接敌机会':'到达上限，未接敌'}</b>　${r.n} 轮，${r.side?'敌':'我'}方阶段<br>
      进攻 ${fmt(r.offense)} · 威胁 ${fmt(r.danger)} · 总分 ${fmt(r.value)}<br>
      终点敌距 ${r.distance} 格${r.ally?' · 队友相距 '+r.support+' 格':''}`
    $('played').innerHTML=played?`<b>实战 · ${alias.map(title).join(' / ')}</b>　${describe(played)} · ${played.rounds} 回合`:
      '<b>仅有预测</b>　该落点未单独重排到终局'
    $('stats').textContent=`本深度全树 · ${s.legal} 个合法移动中保留 ${s.roots} 个首步，展开 ${s.nodes} 个分支节点，剪枝 ${s.cuts} 次，跳过 ${s.skipped} 个备选。`
    $('out').innerHTML=['original',...tests].map(a=>{
      const orig=a==='original',p=order(orig?'reset':a),t=orig?row.original:row.results[a]
      return `<tr class="${!orig&&alias.includes(a)?'selected':''}">
        <td>${label[a]}${a===k?' *':''}</td><td>${xy(p)}</td><td>${orig?'—':a==='reset'?'保留':'改招'}</td>
        <td>${describe(t)}</td><td>${t.rounds}</td><td>${t.losses}</td><td>${t.actions}</td></tr>`
    }).join('')
    const originalBest=tree.ranks[0].original
    $('picked').textContent=`${label[k]}实测首步 ${xy(order(k))}。${originalBest?'总分第一仍是原步，实验选了最佳替代。':'实验选了总分第一的替代。'}`
    $('step').max=r.line.length
    $('step').value=r.line.length
    draw()
  }
  function depth(){
    if(!row)return
    const k=$('depth').value
    tree=row.trees[k]
    $('candidate').innerHTML=tree.ranks.map((r,j)=>{
      const names=tested(row,r.action).map(title)
      return `<option value="${j}">${j+1} · ${xy(r.action)} · ${fmt(r.value)} 分 · ${r.original?'原步':names.join('/')||'未实测'}</option>`
    }).join('')
    choose(tree.ranks.findIndex(r=>similar(r.action,order(k))))
  }
  function scene(){
    row=visible[index]
    $('viewer').hidden=!row
    $('prev').disabled=index<=0
    $('next').disabled=index+1>=visible.length
    $('count').textContent=row?`${index+1} / ${visible.length}`:'无匹配局面'
    if(!row)return
    $('scene').value=index
    $('headline').textContent=`${row.id} · ${row.players} 方 · 席 ${row.seat} · 第 ${row.round} 回合 · 全局第 ${row.offset+1} 步`
    $('proof').innerHTML=['original',...tests].map(k=>`<div>${label[k]} <code>${h((k==='original'?row.original:row.results[k]).hash)}</code></div>`).join('')
    depth()
  }
  function filter(){
    const q=$('q').value.trim().toLowerCase(),f=$('filter').value
    visible=data.cases.filter(r=>{
      if(!r.id.toLowerCase().includes(q))return false
      if(f==='change')return changed(r)
      if(f==='deep')return deepOnly(r)
      if(f==='win')return !r.original.win&&steps.some(k=>r.results[k].win)
      if(f==='loss')return r.results.reset.win&&steps.some(k=>!r.results[k].win)
      if(f==='long')return r.trees.five.ranks.find(t=>!t.original).n>=3
      return true
    })
    $('scene').innerHTML=visible.map((r,j)=>`<option value="${j}">${h(r.id)}　${r.players} 方 · 第 ${r.round} 回合${changed(r)?' · 首步分歧':''}</option>`).join('')
    index=0
    scene()
  }
  $('q').oninput=$('filter').onchange=filter
  $('prev').onclick=()=>{index--;scene()}
  $('next').onclick=()=>{index++;scene()}
  $('scene').onchange=()=>{index=+$('scene').value;scene()}
  $('depth').onchange=depth
  $('candidate').onchange=()=>choose(+$('candidate').value)
  $('whole').onchange=$('step').oninput=draw
  $('zoom').onchange=()=>{
    draw()
    const frame=$('frame')
    frame.scrollTop=(frame.scrollHeight-frame.clientHeight)/2
    frame.scrollLeft=(frame.scrollWidth-frame.clientWidth)/2
  }
  $('back').onclick=()=>{$('step').stepDown();draw()}
  $('forward').onclick=()=>{$('step').stepUp();draw()}
  $('legend').innerHTML=Object.values(codes).map(([name,fill])=>`<span><i style="background:${fill}"></i>${name}</span>`).join('')
  $('command').textContent='node scripts/mistvale-evolution-contact-report.mjs --group '+data.group+' --verify'
  summary()
  filter()
}

export function render(data){
  const json=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none';form-action 'none'">
<title>雾河 · 多步接敌</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#193836;background:#f3f2e9;font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1160px;margin:auto;padding:20px}header,nav,.flex,.bar,#legend{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
h1,h2,h3,p{margin:0}h1{font-size:26px}h2{font-size:18px}h3{font-size:16px}p,small{color:#4c6764}
p{margin:7px 0}small{display:block;font-size:13px}#wins,.body,.filters{display:grid;gap:8px;min-width:0}
#wins{grid-template-columns:repeat(5,1fr);margin-top:11px}#wins div{background:#1c494c;border-radius:9px;padding:10px 14px;color:white}
#wins div:nth-child(n+3){background:#0f6054}#wins strong{margin-left:14px;font-size:18px;color:#ffde91}#wins small{color:#e3efe6}
nav{margin:10px 0 13px}button,select,input{background:white;font:inherit;color:inherit;border:1px solid #adbfbb;border-radius:7px;min-width:0;padding:6px 10px}
button,select,summary,label{cursor:pointer}button{background:#18564e;color:white;border:0}button:disabled{opacity:.48}input{accent-color:#0f6054}
#scene,#candidate,#step{flex:1}#q{width:145px}#viewer,footer{background:#fff;border-radius:12px;margin-bottom:12px;padding:16px}
.filters{grid-template-columns:1fr 1fr;align-items:center;margin-bottom:11px}.filters .flex{flex-wrap:nowrap;min-width:0}
.body{grid-template-columns:minmax(0,1.8fr) minmax(320px,1fr);gap:16px}.body>*{min-width:0}
#frame{height:clamp(320px,55vh,560px);overflow:auto;border-radius:9px;background:#f2f4ef}
#map{display:block;width:100%;height:100%}
#map text{font-weight:700;text-anchor:middle}.halo{stroke:white;stroke-width:5px;paint-order:stroke}
[data-rank]{cursor:pointer}[data-rank]:hover polygon{stroke:#af6b00;stroke-width:5}
#legend{gap:6px;font-size:12px;color:#354a47}#legend span{display:inline-flex;align-items:center}i{width:11px;height:11px;margin-right:3px;border-radius:3px}
.bar{margin:9px 0}.bar button{padding:4px 10px}#info{min-height:1.5em;margin:5px 0;font-size:13px}
#forecast,#played{padding:10px 12px;margin:0 0 8px;border-radius:8px;background:#e2f2ee}#played{background:#fff2d6}
#party{list-style:none;margin:8px 0;padding:0}li{display:flex;align-items:center;flex-wrap:wrap;gap:5px}li small{margin-left:auto}
table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #e2ebe5;padding:5px;text-align:right}
th{text-align:right;font-size:14px;color:#456864}th:first-child,td:first-child{text-align:left}
#path button{padding:2px 8px;font-size:13px}.selected{background:#e0f2ee}.green{color:#006454}.red{color:#ae4423}
#results{border-top:1px solid #d5e0da;margin-top:10px;padding-top:10px}#results h3{display:inline}
details{margin:10px 0;font-size:14px}summary{font-weight:600;color:#0c5c55}code{overflow-wrap:anywhere;font-size:13px}
footer{font-size:14px}
@media(max-width:870px){main{padding:10px}.body,.filters{grid-template-columns:1fr}#scene{flex-basis:100%}#viewer,footer{padding:12px}
#wins{gap:4px}#wins div{padding:6px;text-align:center;font-size:13px}#wins strong{margin:0;display:block;font-size:16px}
#wins small{font-size:12px}#frame{height:390px}th,td{font-size:13px;padding:4px 2px}.bar{gap:4px}#step{min-width:75px}}
@media(max-width:480px){body{font-size:14px}#wins div{font-size:12px;padding:4px 1px}#wins small{font-size:11px}
#q{flex:1}#results table td,#results th{font-size:12px}#viewer{padding:8px}.bar button{padding:4px 7px}#caption{flex-basis:100%}}
</style></head><body><main>
<header><h1>雾河 · 多步接敌</h1><span id="scope"></span></header>
<div id="wins"></div><p id="sample"></p>
<nav aria-label="筛选局面"><input type="search" id="q" placeholder="输入局号" aria-label="输入局号">
<select id="filter" aria-label="筛选"><option value="">全部可比局面</option><option value="change">深度改变首步</option>
<option value="long">深度 5 预测至第 3 轮或更晚</option><option value="win">有改招翻胜</option>
<option value="deep">仅深度 3 或 5 翻胜</option><option value="loss">相对重排翻败</option></select>
<select id="scene" aria-label="选择原局"></select><span id="count" aria-live="polite"></span><button id="prev">上一局</button><button id="next">下一局</button></nav>
<section id="viewer"><div class="filters"><h2 id="headline"></h2>
<div class="flex"><select id="depth" aria-label="预测深度"><option value="one">深度 1</option><option value="three">深度 3</option><option value="five" selected>深度 5</option></select>
<select id="candidate" aria-label="选择首步落点"></select></div></div>
<div class="body"><div>
<div id="frame"><svg id="map" role="img" xmlns="http://www.w3.org/2000/svg" aria-label="观察者六角地图及预测落点连线"></svg></div>
<div class="bar"><button id="back">上步</button><input type="range" id="step" min="0" step="1" aria-label="逐步查看预测"><button id="forward">下步</button>
<span id="caption"></span><label><input type="checkbox" id="whole">全图</label>
<select id="zoom" aria-label="地图缩放"><option value="1">适应</option><option value="1.8">1.8 倍</option><option value="3">3 倍</option></select></div>
<div id="legend"></div><div id="info"></div>
<small>按出发方视角，奇数列向下错半格。数字是候选排名，空心点标先前步序，虚线连接预测落点。金圈标预判接敌时的相关站位，具体交锋对象未记录。</small></div>
<aside><div id="forecast"></div><div id="played"></div><ul id="party"></ul>
<table><thead><tr><th>预测步</th><th>我方</th><th>队友</th><th>敌方</th></tr></thead><tbody id="path"></tbody></table>
<small>点步序回看。圆点表示位置不变。每轮先我后敌，预测遇到可交锋机会就停止。</small>
<p id="stats"></p></aside></div>
<div id="results"><h3>归档实战 · 只指定第一步</h3><p id="picked"></p>
<table><thead><tr><th>方案</th><th>首步落点</th><th>换招</th><th>终局</th><th>回合</th><th>己损</th><th>指令</th></tr></thead>
<tbody id="out"></tbody></table>
<p>星号标当前深度实际采用的方案，底色标与所选落点一致的重排记录。原局保留原队列，原步重排走同一步后重新规划。指令数含所有阵营。</p></div>
<details><summary>本局轨迹摘要</summary><div id="proof"></div></details></section>
<footer><strong>怎样区分预测与实战</strong>
<p>搜索在当时已知的地图上选择少量落点，再交替推演我方、队友与一名可见对手。每个深度都从原局同一步开始。最优替代可低于原步。分数综合地形、进度、队形和交锋期望，不代表胜率。剪枝只发生在入选走法中。</p>
<p>没有记录逐格路线，连线可能跨越障碍。后续移动、队友配合和接敌时点都是预测。实际续局交由原 AI 自主决策，未逐步对照双方实走。训练样本中的多次试走彼此相关，不能据此推算独立评测胜率。</p>
<details><summary>数据校验</summary><p>contact-trials 已归档记录。运行 <code id="command"></code> 复核。</p><div id="refs"></div></details>
</footer></main>
<script>(${contactView.toString()})(${json})</script></body></html>
`
}

export async function report({group='hard',verify=false}={}){
  assert.ok(['hard','test'].includes(group))
  const {readTrials}=await import('./mistvale-evolution-contact-trials.mjs')
  const data=prepare(readTrials(group),group)
  const name=group==='hard'?'多步接敌.html':'多步接敌-留出.html'
  const file=fileURLToPath(new URL('../training/mistvale/evolution/duels/'+name,import.meta.url))
  const html=render(data)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html),'Changed contact report')
  return {file,group,digest:digest(html),offered:data.cases.length,all:data.all,stats:data.stats,
    changed:data.changed,unique:data.unique}
}

if(import.meta.main){
  const {values}=parseArgs({options:{group:{type:'string'},verify:{type:'boolean'}}})
  console.log(JSON.stringify(await report(values)))
}
