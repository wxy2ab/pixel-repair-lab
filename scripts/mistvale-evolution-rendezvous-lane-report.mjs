// Both forecasts reuse the same sealed observations and encounter labels.
// Draw only the public corridor that produced a selected lane candidate.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {archive as original,render as originalPage} from './mistvale-evolution-rendezvous-report.mjs'
import {frames} from './mistvale-evolution-rendezvous-observe.mjs'
import {readForecast} from './mistvale-evolution-rendezvous-forecast.mjs'
import {readLane} from './mistvale-evolution-rendezvous-lane-fit.mjs'
import {corridor} from './mistvale-evolution-rendezvous-lanes.mjs'

const file=fileURLToPath(new URL('../training/mistvale/evolution/encounters/遭遇点预测-路线.html',import.meta.url))
const kinds={home:'我方主堡附近',away:'对方主堡附近',hold:'我方前锋固守',push:'对方前锋固守',
  balance:'按速度相向',flank:'向我方领主',siege:'向对方领主',track:'按最近动向',lane:'按地形绕行'}

export function project(s,prediction){
  const {chance,zones}=prediction
  const point=p=>{
    const {x,y}=p
    assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<s.w&&y<s.h)
    return {x,y}
  }
  const lord=side=>s.units.find(u=>u.side===side&&u.type==='leader')??s.homes.find(u=>u.side===side)
  const routes={},same=(a,b)=>a&&a.x===b.x&&a.y===b.y
  assert.ok(zones.length>0&&zones.length<=3)
  const list=zones.map(({own,foe,step,side,score,init,kind},index)=>{
    assert.ok(Object.hasOwn(kinds,kind))
    assert.ok(Number.isInteger(step)&&step>=1&&step<=5)
    assert.ok(Number.isInteger(side)&&side>0&&side<s.players)
    assert.ok([chance,score,init].every(t=>Number.isFinite(t)&&t>=0&&t<=1))
    if(kind==='lane'){
      const path=routes[side]??=corridor(s,lord(0),lord(side))
      const pos=path.findIndex(p=>same(p,own))
      assert.ok(pos>=0&&same(path[pos+2],foe),'Forecast outside public corridor')
    }
    return {rank:index+1,own:point(own),foe:point(foe),step,side,score,init,kind:kinds[kind]}
  })
  return {chance,zones:list,routes}
}

export async function archive(){
  const group='dev-10',old=await original(),before=readForecast(group)
  const observed=frames(group),{dir,rows,summary:s}=readLane(group)
  const raw=packed(join(dir,'predictions.json.gz'))
  assert.deepEqual(read(join(dir,'predictions.json')),{source:digest(observed.seal),model:s.model,data:digest(raw)})
  assert.equal(s.source,digest(observed.seal))
  assert.equal(s.raw,digest(raw))
  assert.equal(s.truth,before.summary.targets)
  assert.deepEqual(s.previous,before.summary.stats)
  assert.equal(rows.length,old.decisions.length)
  const originals=packed(join(before.dir,'predictions.json.gz'))
  assert.equal(digest(originals),before.summary.predictions)
  assert.equal(raw.length,originals.length)
  const index=new Map()
  for(const [j,{prediction,previous,...key}] of raw.entries()){
    assert.deepEqual({...key,prediction:previous},originals[j])
    index.set(key.id+'@'+key.offset,raw[j])
  }
  assert.equal(index.size,raw.length)
  const observations=new Map()
  for(const r of observed.rows)for(const f of r.frames)observations.set(r.id+'@'+f.offset,f.observation)
  const decisions=rows.map(({actual,previous,prediction,...r},j)=>{
    const key=r.id+'@'+r.offset
    assert.deepEqual({...r,prediction:previous,actual},before.rows[j])
    assert.deepEqual({...r,prediction,previous},index.get(key))
    const {chance,zones,...publicFrame}=old.decisions[j]
    return {...publicFrame,previous:{chance,zones},...project(observations.get(key),prediction)}
  })
  return {...old,decisions,refs:{...old.refs,lane:s.data,raw:s.raw,model:s.model}}
}

function compareVersions(data,update){
  const $=id=>document.getElementById(id)
  const xy=p=>`(${p.x},${p.y})`
  const swap=f=>legacy?{...f,...f.previous}:f
  let legacy=false
  const result=(f,z,a)=>compare(z,a,f.seat,f.players)
  function count(j){
    const f=data.decisions[j],a=data.truth[j]
    const hit=p=>+result(f,p.zones[0],a).hit
    return a?hit(f)-hit(f.previous):0
  }
  function tally(subset){
    const box=$('swing')
    if($('hide').checked){box.textContent='';return}
    const rows=subset.filter(j=>data.truth[j])
    if(!rows.length){box.textContent='';return}
    const n=rows.length
    const metrics=(old,k)=>rows.filter(j=>{
      const f=data.decisions[j],t=old?f.previous:f
      return t.zones.slice(0,k).some(z=>result(f,z,data.truth[j]).hit)
    }).length
    const gains=rows.filter(j=>count(j)>0).length,drops=rows.filter(j=>count(j)<0).length
    box.innerHTML=`<b>同帧对照 · ${n} 帧</b><span>首选 ${metrics(true,1)} → ${metrics(false,1)}　新增 ${gains} · 回退 ${drops}</span><span>前三 ${metrics(true,3)} → ${metrics(false,3)}</span>`
  }
  function draw(j,z){
    const f=data.decisions[j],a=$('hide').checked?null:data.truth[j]
    const other=legacy?f:f.previous
    const overlay=$('overlay').checked
    const toXY=p=>[48+p.x*72,42+p.y*84+42*(p.x&1)]
    const route=!legacy&&z.kind==='按地形绕行'?f.routes[z.side]:null
    const wire=route?route.map(p=>toXY(p).join(',')).join(' '):''
    $('routeLine').innerHTML=wire?`<polyline points="${wire}" fill="none" stroke="white" stroke-width="14"/>
      <polyline points="${wire}" stroke="#6a3593" stroke-width="8" fill="none" stroke-linejoin="round"/>`:''
    const shadow=$('shadow')
    if(overlay){
      const b=atlas({...f,zones:other.zones},data.strips,0,1)
      shadow.innerHTML=b.forecast
      for(const g of shadow.querySelectorAll('g')){
        const color=g.querySelector('circle').getAttribute('fill')
        g.innerHTML=`<rect x="-36" y="-36" width="72" height="72" stroke="white" fill="none" stroke-width="11"/>
        <rect x="-36" y="-36" width="72" height="72" stroke="${color}" fill="none" stroke-width="7"/>`
      }
    }else shadow.textContent=''
    $('versionLegend').textContent=`数字圆点为${legacy?'第一版':'路线版'}预测。`+
      (overlay?`方框和虚线为${legacy?'路线版':'第一版'}首选。`:'')+(wire?'紫线为按地形估出的通路。':'')
    $('versions').innerHTML=[f.previous,f].map((p,i)=>{
      const t=p.zones[0],e=result(f,t,a)
      const bottom=e?`<small>我偏 ${e.own} 格 · 敌偏 ${e.foe} 格　${e.hit?'命中':e.right?'未命中':'对手不符'}</small>`:''
      return `<button aria-pressed="${legacy===!i}" data-model="${i}">
        <strong>${i?'路线版':'第一版'}首选</strong> · ${t.kind} · 敌席 ${(f.seat+t.side)%f.players}
        <div><b class="own">我 ${xy(t.own)}</b> <b class="foe">敌 ${xy(t.foe)}</b> · 第 ${t.step} 步</div>${bottom}</button>`
    }).join('')
    for(const b of $('versions').querySelectorAll('button'))b.onclick=()=>{legacy=b.dataset.model==='0';update()}
    $('versionName').textContent=legacy?'第一版':'路线版'
  }
  $('overlay').onchange=update
  return {swap,tally,draw,count}
}

// Keep the frozen original release intact. Fail closed if an attachment
// point in its HTML or script changes, instead of publishing a partial UI.
export function render(data){
  let page=originalPage(data)
  function replace(key,text){
    const i=page.indexOf(key)
    assert.ok(i>=0&&i===page.lastIndexOf(key),'Changed base report: '+key)
    page=page.slice(0,i)+text+page.slice(i+key.length)
  }
  replace('<title>雾河 · 遭遇点预测</title>','<title>雾河 · 遭遇点预测 · 路线对照</title>')
  replace('<h1>雾河 · 遭遇点预测</h1>','<h1>雾河 · 遭遇点预测 · 路线对照</h1>')
  replace('</style>',`
#versions{display:grid;grid-template-columns:1fr 1fr;gap:8px;flex:1;min-width:0}
#versions button{background:#f5f6f0;border:2px solid #edf1ed;color:#1b3b42;text-align:left}
#versions button[aria-pressed=true]{background:#def3ef;border-color:#176756}
#versions button:hover{border-color:#54908a}#versions small{font-size:14px}
#versions b{display:inline-block;margin-right:8px}
#swing:not(:empty){display:flex;gap:18px;flex-wrap:wrap;background:#184d4d;color:white;padding:8px 14px;border-radius:8px;margin-top:8px}
#shadow,#routeLine{pointer-events:none}
#shadow path{stroke-dasharray:15 11}#shadow path:not([stroke]){display:none}
#versionLegend{color:#224e56}#switches{margin-top:10px}#switches p{max-width:348px;font-size:14px}
#versionName{font-size:14px}#chance{padding:9px 12px}
@media(max-width:850px){#versions{flex-basis:100%}#switches p{max-width:none}}
@media(max-width:510px){#versions button{padding:4px;font-size:13px}#versions small{font-size:12px}#swing:not(:empty){gap:5px}}
</style>`)
  replace('<option value="wrong">','<option value="gain">路线版新增命中</option><option value="drop">路线版回退</option><option value="wrong">')
  replace('首选全部误差','路线版首选误差')
  replace('<div id="metrics"></div>','<div id="metrics"></div><div id="swing"></div>')
  replace('<div class="columns"><article>',`<div class="line" id="switches">
<div id="versions" aria-label="选择主图版本"></div>
<div><label><input type="checkbox" id="overlay" checked> 叠加另一版首选</label>
<p>点版本卡切换主图，保留同一观察帧。<span id="versionLegend"></span></p></div>
</div><div class="columns"><article>`)
  replace('<g id="estimate"></g>','<g id="estimate"><g id="routeLine"></g><g id="shown"></g><g id="shadow"></g></g>')
  replace('<aside><div id="chance">','<aside><b id="versionName"></b><div id="chance">')
  replace('按实际提前量核对模型首选','按实际提前量核对路线版首选')
  replace('模型首选命中','路线版首选命中')
  replace('5 步内交锋 ${total} 帧','窗口内交锋 ${total} 帧')
  replace('筛选和统计始终使用模型原顺序。','误差筛选与下表始终按路线版原顺序计算，新增与回退均对照两版首选。')
  replace('<footer><b>怎样读这张图</b>',`<footer><b>怎样读这张图</b>
<p>两版使用同一批开发图和首次交锋记录。路线版同时调整了相对手序、部队速度和地形通路等输入，并重新训练。两版间的差异不能单独归因于道路。</p>
<p>仅在选中路线版「按地形绕行」时绘制紫线。模型连接两侧可见主将或其公开起点，避开险峰，水域代价 7，森林与山丘 4，未知格统一 3，其余 2。这条假设通路不代表实际行军命令，也不会揭开迷雾。</p>`)
  replace('mistvale-evolution-rendezvous-report.mjs --verify','mistvale-evolution-rendezvous-lane-report.mjs --verify')
  replace('function viewer(data){',compareVersions.toString()+'\nfunction viewer(data){')
  replace('  const frame=()=>frames[current]',`  const versions=compareVersions(data,()=>{chosen=0;projection()})
  const frame=()=>versions.swap(frames[current])`)
  replace('f=>f.chance>=.5&&f.zones.length>=2&&f.units.some(t=>t[3])',"f=>f.chance>=.5&&f.zones[0].kind==='按地形绕行'")
  replace("$('estimate').innerHTML=b.forecast","$('shown').innerHTML=b.forecast\n    versions.draw(current,zones[chosen])")
  replace('    byLead()','    byLead()\n    versions.tally(subset)')
  replace("          if(!e)continue",`          if(!e)continue
          if(err==='gain'&&versions.count(j)!==1||err==='drop'&&versions.count(j)!==-1)continue`)
  replace('<option value="1">首组</option>', '<option value="1" selected>首组</option>')
  replace('<option value="3" selected>前三组</option>', '<option value="3">前三组</option>')
  return page
}
export async function report({verify=false}={}){
  const data=await archive()
  const html=render(data)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html),'Changed lane viewer')
  return {file,hash:digest(html),frames:data.decisions.length,contacts:data.truth.filter(Boolean).length}
}
if(import.meta.main)console.log(JSON.stringify(await report(parseArgs({options:{verify:{type:'boolean'}}}).values)))
