// A viewer of sealed observations and forecasts. No map generator,
// replay, controller or full-game state is consulted by this module.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {fileURLToPath} from 'node:url'
import {digest} from './mistvale-v13-auto-jobs.mjs'

const file=fileURLToPath(new URL('../training/mistvale/evolution/encounters/遭遇点预测.html',import.meta.url))
const kinds={home:'我方主堡附近',away:'对方主堡附近',hold:'我方前锋固守',push:'对方前锋固守',
  balance:'按速度相向',flank:'向我方领主',siege:'向对方领主',track:'按最近动向'}

// Mistvale uses an odd-column offset grid. The distance is symmetric
// but the predicted and observed own/foe endpoints are never swapped.
export function distance(a,b){
  const q=a.x-b.x,r=a.y-(a.x>>1)-b.y+(b.x>>1)
  return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
}
export function compare(zone,event,seat,players){
  if(!zone||!event)return null
  const own=distance(zone.own,event.own),foe=distance(zone.foe,event.foe)
  const error=Math.max(own,foe),right=(seat+zone.side)%players===event.other
  return {own,foe,error,right,hit:right&&error<=3}
}
function probability(x){
  assert.ok(Number.isFinite(x)&&x>=0&&x<=1+1e-9,'Bad forecast probability')
}
function cell(p,w,h){
  assert.ok(p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&
    p.x<w&&p.y<h&&!(p.z??0),'Invalid contact endpoint')
  return {x:p.x,y:p.y}
}
export function prepare(observed,forecast){
  assert.equal(forecast.summary.data,digest(forecast.rows))
  const catalog=new Map(),strips=[],ids=new Map()
  const intern=s=>{
    if(!ids.has(s)){ids.set(s,strips.length);strips.push(s)}
    return ids.get(s)
  }
  for(const t of observed.rows)for(const {observation,offset} of t.frames){
    const key=t.id+':'+offset
    assert.ok(!catalog.has(key),'Repeated public observation')
    catalog.set(key,{observation,t})
  }
  const decisions=[],truth=[],last=new Map()
  for(const f of forecast.rows){
    const {id,seat,i,offset,round,prediction:p,actual:a}=f,key=id+':'+offset
    const stored=catalog.get(key)
    assert.ok(stored,'Missing or reused public observation')
    catalog.delete(key)
    const {t,observation:s}=stored,{w,h,tiles,players}=s
    assert.deepEqual([id,seat,i,round],[i+'/'+seat,t.seat,t.i,s.round])
    assert.ok(players>=2&&players<=4&&seat>=0&&seat<players)
    assert.deepEqual([f.players,f.fog],[players,s.fog])
    assert.ok(tiles.length===h&&tiles.every(r=>r.length===w))
    const prev=last.get(id)
    assert.ok(!prev||offset>prev.offset&&round>prev.round,'Changed observation order')
    probability(p.chance)
    const units=s.units.map(u=>{
      const {x,y}=cell(u,w,h)
      assert.ok(tiles[y][x]!=='?'&&u.side>=0&&u.side<players,'Unit outside public vision')
      assert.ok([u.id,u.side,u.hp,u.maxHp,u.reach].every(Number.isFinite))
      assert.ok(['lord','line','armor','blade','rider','wing','bow','spell','mend'].includes(u.role))
      return [x,y,u.id,u.side,u.role,u.hp,u.maxHp,u.reach]
    })
    // Do not pass a later snapshot or any unused/private fields to the page.
    assert.ok(p.zones.length>=1&&p.zones.length<=3)
    const zones=p.zones.map(({side,own,foe,score,step,init,kind},k)=>{
      probability(score)
      probability(init)
      assert.ok(Number.isInteger(side)&&side>=1&&side<players&&Number.isInteger(step)&&step>=1&&step<=5)
      assert.ok(Object.hasOwn(kinds,kind),'Unknown encounter template')
      return {rank:k+1,side,own:cell(own,w,h),foe:cell(foe,w,h),score,step,init,kind:kinds[kind]}
    })
    const chance=p.chance
    decisions.push({id,seat,offset,round,players,w,h,fog:s.fog,tiles:tiles.map(intern),units,zones,chance})
    let event=null
    if(a){
      const {step,other,initiated,kind}=a
      assert.ok(a.offset>=offset&&step>=1&&step<=5&&other!==seat&&other>=0&&other<players)
      assert.equal(step,1+a.round-round-Number(!initiated&&other<seat))
      assert.ok(typeof initiated==='boolean'&&['attack','skill'].includes(kind))
      event={offset:a.offset,round:a.round,own:cell(a.own,w,h),foe:cell(a.foe,w,h),step,other,initiated,kind}
    }
    if(prev?.event)assert.deepEqual({...event,step:0},{...prev.event,step:0},'Changed first contact')
    truth.push(event)
    last.set(id,{round,offset,event})
  }
  assert.ok(decisions.length,'No scored forecasts')
  return {group:observed.plan.group,decisions,truth,strips,refs:{frames:digest(observed.seal),
    rows:digest(forecast.rows),summary:digest(forecast.summary)}}
}

function atlas(frame,strips,selected,shown){
  const {w,h,tiles,units,zones,players,seat}=frame
  const terrain={'.':['平地','#e8ead5'],r:['道路','#eed6a1'],v:['村庄','#e5aa65'],f:['森林','#92b397'],
    h:['山丘','#c9ac7b'],m:['险峰','#838989'],w:['水域','#92c2d9'],b:['石桥','#c9c4b6'],c:['城墙','#a4abaa'],
    k:['主堡','#db9284'],'?':['未知','#263e49']}
  const roles={lord:'主将',line:'前排',armor:'重甲',blade:'近战',rider:'骑兵',wing:'飞行',bow:'远射',spell:'法术',mend:'治疗'}
  const geometry='-24,-42 24,-42 48,0 24,42 -24,42 -48,0'
  const start=p=>[48+72*p.x,42+84*p.y+42*(p.x&1)]
  const points=[[-24,-42],[24,-42],[48,0],[24,42],[-24,42],[-48,0]]
  const colors=['#165898','#b2461d']
  const cells=[],terrainText=[],predictions=[]
  function description(x,y){
    const u=units.find(t=>t[0]===x&&t[1]===y)
    const ground=terrain[strips[tiles[y]][x]][0]
    return `(${x}, ${y}) · ${ground}`+(u?
      ` · ${u[3]?'敌':'我'}方席 ${(seat+u[3])%players} · ${roles[u[4]]} #${u[2]} · 生命 ${u[5]}/${u[6]} · 射程 ${u[7]}`:'')
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=strips[tiles[y]][x],u=units.find(v=>v[0]===x&&v[1]===y)
    const info=description(x,y)
    terrainText.push(info)
    cells.push(`<g transform="translate(${start({x,y})})" data-cell="${y*w+x}">
      <title>${info}</title><polygon points="${geometry}" fill="${terrain[t][1]}" stroke="#fff" stroke-opacity="${t==='?'?.1:.62}" stroke-width="2"/>
      ${u?`<circle r="30" fill="${u[3]?'#8d4d34':'#285d83'}" stroke="white" stroke-width="3"/>
        <text y="12" font-size="36" fill="#fff">${roles[u[4]][0]}</text>`:''}</g>`)
  }
  // Outline the exact inclusive three-hex neighborhoods, clipped at
  // the edge of the board. A prediction may extend into unknown space.
  function area(p,ink,focus){
    const fill=[],border=[]
    for(let y=Math.max(0,p.y-3);y<=Math.min(h-1,p.y+3);y++)for(let x=Math.max(0,p.x-3);x<=Math.min(w-1,p.x+3);x++){
      if(distance(p,{x,y})>3)continue
      const [cx,cy]=start({x,y}),r=y+(x&1)
      const shape=points.map(([dx,dy])=>[cx+dx,cy+dy])
      fill.push('M'+shape.join('L')+'Z')
      for(const [i,[xx,yy]] of [[x,y-1],[x+1,r-1],[x+1,r],[x,y+1],[x-1,r],[x-1,r-1]].entries()){
        if(xx>=0&&xx<w&&yy>=0&&yy<h&&distance(p,{x:xx,y:yy})<=3)continue
        border.push('M'+shape[i]+'L'+shape[(i+1)%6])
      }
    }
    return `<path fill="${ink}" fill-opacity="${focus?.16:.045}" d="${fill.join('')}"/>
      <path stroke="white" stroke-opacity="${focus?.62:.28}" stroke-width="${focus?10:7}" fill="none" d="${border.join('')}"/>
      <path stroke="${ink}" stroke-width="${focus?7:4}" stroke-linecap="round" ${focus?'':'stroke-dasharray="12 10"'}
        fill="none" d="${border.join('')}"/>`
  }
  const order=zones.map((_,k)=>k).filter(k=>k<shown&&k!==selected).reverse()
  if(zones[selected])order.push(selected)
  const pins=[]
  for(const k of order){
    const z=zones[k],focus=k===selected
    for(const [i,p] of [z.own,z.foe].entries()){
      const ink=colors[i],r=focus?34:26
      predictions.push(area(p,ink,focus))
      pins.push(`<g transform="translate(${start(p)})"><circle r="${r}" fill="${ink}" stroke="white" stroke-width="5"/>
        <text y="14" fill="white" font-size="42">${k+1}</text></g>`)
    }
  }
  return {view:`-15 -15 ${72*w+54} ${84*h+72}`,cells:cells.join(''),forecast:predictions.join('')+pins.join(''),
    terrainText,terrain}
}
function contactOverlay(event){
  if(!event)return ''
  const pin=p=>[48+72*p.x,42+84*p.y+42*(p.x&1)]
  const [from,to]=event.initiated?[pin(event.own),pin(event.foe)]:[pin(event.foe),pin(event.own)]
  const line=`d="M${from}L${to}"`
  const point=(p,own)=>{
    const first=event.initiated===own
    const dy=p.y===0?50:-50
    return `<g transform="translate(${pin(p)})">
      <path d="M0 -54L54 0L0 54L-54 0Z" stroke="white" stroke-width="17" fill="none"/>
      <path d="M0 -54L54 0L0 54L-54 0Z" stroke="${own?'#064c8b':'#b23510'}" stroke-width="10" fill="none"/>
      ${first?`<circle cy="${dy}" r="21" fill="#152f2d" stroke="white" stroke-width="3"/><text y="${dy+10}" font-size="27" fill="white">先</text>`:''}</g>`
  }
  return `<path ${line} stroke="white" stroke-width="15"/><path ${line} stroke="#193532" stroke-width="7"/>
    ${point(event.own,true)}${point(event.foe,false)}`
}
function viewer(data){
  'use strict'
  const $=id=>document.getElementById(id)
  const xy=p=>`(${p.x},${p.y})`
  const pct=p=>`${(p*100).toFixed(1)}%`
  const frames=data.decisions
  const size=(a,fn)=>new Set(a.map(fn)).size
  const over=(a,s)=>`<div><strong>${a}</strong><small>${s}</small></div>`
  const toggle=$('hide')
  const ref=(f,z)=>(z.side+f.seat)%f.players
  const evidence=(j,z)=>compare(z,data.truth[j],frames[j].seat,frames[j].players)
  // Default position depends only on the forecast frame, never on a hit.
  let current=frames.findIndex(f=>f.chance>=.5&&f.zones.length>=2&&f.units.some(t=>t[3]))
  if(current<0)current=0
  let subset=[],chosen=0,at=0
  const frame=()=>frames[current]
  const ordered=()=>{
    const a=[...frame().zones]
    if($('order').value==='prob')a.sort((a,b)=>b.score-a.score)
    return a
  }
  function reveal(){
    if(current<0)return
    const hidden=toggle.checked
    const f=frame(),event=data.truth[current],z=ordered()[chosen]
    $('real').innerHTML=hidden?'':contactOverlay(event)
    $('realLegend').hidden=hidden
    $('actual').hidden=hidden
    $('actual').textContent=''
    if(hidden)return
    if(!event){
      $('actual').innerHTML='<h3>实战 · 窗口内未交锋</h3><p>这 5 步内未记录到本席与其他玩家交锋，位置误差不计。</p>'
      return
    }
    const err=evidence(current,z)
    const first=event.initiated?'我方':'敌方'
    $('actual').innerHTML=`<h3>实战 · 第 ${event.step} 步，${first}先手</h3>
      <p>第 ${event.round} 回合 · 全局第 ${event.offset+1} 条指令 · ${event.kind==='attack'?'普通攻击':'攻击技能'}</p>
      <div class="ends"><b class="own">我 ${xy(event.own)}</b><b class="foe">敌席 ${event.other} ${xy(event.foe)}</b></div>
      ${err?`<div class="errors"><span>我方偏差 ${err.own} 格</span><span>敌方偏差 ${err.foe} 格</span><span>最大 ${err.error} 格</span></div>
      <p><b>${err.hit?'双端命中':err.right?'超出三格范围':'对手阵营不符'}</b> · ${z.step===event.step?'时点相符':`时点${z.step>event.step?'偏晚':'偏早'} ${Math.abs(z.step-event.step)} 步`} · ${(z.init>=.5)===event.initiated?'先手相符':'先手不符'}</p>`:'没有候选区域'}` 
  }
  function projection(){
    if(current<0)return
    const f=frame(),zones=ordered(),n=Math.min(+$('limit').value,zones.length)
    if(chosen>=n)chosen=0
    const b=atlas({...f,zones},data.strips,chosen,n)
    $('board').setAttribute('viewBox',b.view)
    $('land').innerHTML=b.cells
    $('estimate').innerHTML=b.forecast
    const inspect=e=>{
      const t=e.target.closest('[data-cell]')
      if(t)$('location').textContent=b.terrainText[+t.dataset.cell]
    }
    $('land').onpointermove=$('land').onclick=inspect
    $('location').textContent='指向或轻触地格，查看当时可见的地形和单位。'
    $('palette').innerHTML=Object.values(b.terrain).map(([name,c])=>`<span><i style="background:${c}"></i>${name}</span>`).join('')
    const own=f.units.filter(u=>!u[3]).length
    $('headline').textContent=`图 ${f.id.split('/')[0]} · 席 ${f.seat} · 第 ${f.round} 回合开始`
    $('scene').textContent=`${f.players} 方 · ${f.fog?'有雾':'明图'} · 己方 ${own} 人 · 可见敌方 ${f.units.length-own} 人`
    $('chance').innerHTML=over(pct(f.chance),'5 步内交锋')+over(zones.length?'第 '+zones[0].step+' 步':'—','预计时点')+
      over(zones.length?pct(zones[0].init):'—','我方先手')
    $('zones').innerHTML=zones.slice(0,n).map((z,j)=>`<button data-zone="${j}" aria-pressed="${j===chosen}">
      <span class="ends"><b>${j+1} · ${z.kind}</b><strong>${pct(z.score)}</strong></span>
      <span class="ends"><span class="own">我 ${xy(z.own)}</span><span class="foe">敌席 ${ref(f,z)} ${xy(z.foe)}</span></span>
      <small>模型排名 ${z.rank} · ${f.tiles.some(k=>data.strips[k].includes('?'))&&[z.own,z.foe].some(p=>data.strips[f.tiles[p.y]][p.x]==='?')?'含未知格':'两点地形已知'}</small></button>`).join('')||'<p>本帧没有预测区域。</p>'
    for(const el of $('zones').querySelectorAll('button'))el.onclick=()=>{chosen=+el.dataset.zone;projection()}
    reveal()
  }
  function view(){
    const visible=current>=0
    $('viewer').hidden=!visible
    $('prev').disabled=at<=0
    $('next').disabled=at+1>=subset.length
    $('count').textContent=visible?`${at+1} / ${subset.length} 帧`:'没有匹配的观察帧'
    chosen=0
    if(!visible)return
    const f=frame()
    $('match').value=f.id
    $('turn').innerHTML=subset.filter(j=>frames[j].id===f.id).map(j=>`<option value="${j}">第 ${frames[j].round} 回合</option>`).join('')
    $('turn').value=current
    projection()
  }
  function select(j){
    current=j
    at=subset.indexOf(j)
    view()
  }
  function byLead(){
    $('distribution').hidden=toggle.checked
    if(toggle.checked){$('table').textContent='';return}
    const lines=[]
    for(const step of [1,2,3,4,5,0]){
      const rows=subset.filter(j=>data.truth[j]&&(!step||data.truth[j].step===step))
      const n=rows.length
      if(!n)continue
      const best=rows.map(j=>evidence(j,frames[j].zones[0]))
      const mean=key=>(best.reduce((s,t)=>s+t[key],0)/n).toFixed(2)
      const any=rows.filter(j=>frames[j].zones.some(z=>evidence(j,z).hit)).length
      lines.push('<tr><td>'+(step?'第 '+step+' 步':'合计')+'</td><td>'+n+'</td><td>'+mean('own')+'</td><td>'+mean('foe')+'</td><td>'+best.filter(e=>e.right).length+'</td><td>'+best.filter(e=>e.hit).length+'</td><td>'+any+'</td></tr>')
    }
    $('table').innerHTML=lines.join('')||'<tr><td colspan="7">当前筛选没有窗口内实战交锋。</td></tr>'
  }
  function metrics(){
    byLead()
    const m=subset.map(j=>frames[j]),head=`${size(m,f=>f.id.split('/')[0])} 张图 · ${size(m,f=>f.id)} 席 · ${m.length} 帧`
    if(toggle.checked){$('metrics').textContent=head+' · 已隐藏实战结果';return}
    const live=subset.filter(j=>data.truth[j]),total=live.length
    const hits=(n)=>live.filter(j=>frames[j].zones.slice(0,n).some(z=>evidence(j,z).hit)).length
    $('metrics').textContent=head+(total?` · 5 步内交锋 ${total} 帧 · 模型首选命中 ${hits(1)}/${total}（${pct(hits(1)/total)}） · 前三任一命中 ${hits(3)}/${total}（${pct(hits(3)/total)}）`:' · 无可计距离的交锋')
  }
  function filter(){
    const hidden=toggle.checked
    for(const id of ['lead','error']){
      $(id).disabled=hidden
      if(hidden)$(id).value=''
    }
    const q=$('query').value.trim(),players=$('players').value,fog=$('fog').value
    const lead=$('lead').value,err=$('error').value
    subset=[]
    for(const [j,f] of frames.entries()){
      if((q&&(!f.id.includes(q)))||(players&&f.players!==+players)||(fog&&f.fog!==+fog))continue
      if(!hidden){
        const a=data.truth[j]
        if(lead&&(lead==='early'?!(a?.step>=3):(a?.step??0)!==+lead))continue
        if(err){
          const e=evidence(j,f.zones[0])
          if(!e)continue
          if(err==='hit'&&!e.hit||err==='wrong'&&e.right||err==='miss'&&e.hit||
            err==='near'&&!(e.error>=4&&e.error<=6)||err==='far'&&e.error<7||err==='exact'&&(!e.right||e.error!==0))continue
        }
      }
      subset.push(j)
    }
    $('match').innerHTML=[...new Set(subset.map(i=>frames[i].id))].map(id=>`<option value="${id}">图 ${id.replace('/',' · 席 ')}</option>`).join('')
    if(!subset.length)$('turn').innerHTML=''
    metrics()
    select(subset.includes(current)?current:subset[0]??-1)
  }
  $('prev').onclick=()=>select(subset[at-1])
  $('next').onclick=()=>select(subset[at+1])
  $('match').onchange=()=>select(subset.find(j=>frames[j].id===$('match').value))
  $('turn').onchange=()=>select(+$('turn').value)
  $('zonesOn').onchange=()=>{$('estimate').style.display=$('zonesOn').checked?'':'none'}
  $('order').onchange=()=>{chosen=0;projection()}
  $('limit').onchange=projection
  $('zoom').onchange=()=>{
    const wrap=$('viewport')
    const x=(wrap.scrollLeft+wrap.clientWidth/2)/wrap.scrollWidth
    const y=(wrap.scrollTop+wrap.clientHeight/2)/wrap.scrollHeight
    $('board').style.height=$('board').style.width=$('zoom').value+'%'
    wrap.scrollLeft=x*wrap.scrollWidth-wrap.clientWidth/2
    wrap.scrollTop=y*wrap.scrollHeight-wrap.clientHeight/2
  }
  $('query').oninput=filter
  for(const id of ['lead','error','players','fog'])$(id).onchange=filter
  toggle.onchange=()=>{
    // Remove both post-event filters. Preserve the frame if possible.
    // Rebuild neither the observation nor any forecast from the outcome.
    const z=chosen
    filter()
    chosen=z
    projection()
  }
  $('sources').innerHTML=Object.entries(data.refs).map(([k,v])=>`<div>${k} <code>${v}</code></div>`).join('')
  filter()
}

const template=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>雾河 · 遭遇点预测</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f2f2ea;color:#173942;font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1270px;margin:auto;padding:20px}header,nav,.line,.ends,.errors,#chance,#palette{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
header,.line,.ends,#chance{justify-content:space-between}h1,h2,h3,p{margin:0}h1{font-size:27px}h2{font-size:18px}h3{font-size:16px}
#metrics,p,small,#scene{color:#4b646b}p{margin:6px 0}small{display:block;font-size:13px}
#metrics{font-size:14px}nav{margin:10px 0}button,select,input{background:white;color:inherit;font:inherit;min-width:0;max-width:100%;padding:6px 10px;border:1px solid #b0c0c3;border-radius:7px}
input{accent-color:#126358}button,select,summary,label{cursor:pointer}button{background:#174c50;color:#fff;border:0}button:disabled{opacity:.4}
#query{width:142px}#match{flex:1}#reveal{font-weight:600;background:#dceae7;padding:6px 10px;border-radius:8px}
#viewer,#distribution,footer{background:white;padding:15px;border-radius:12px;margin-top:12px}
.columns{display:grid;grid-template-columns:minmax(0,1fr) 348px;gap:18px;margin-top:10px}.columns>*{min-width:0}
#viewport{height:clamp(430px,63vh,700px);background:#e9efec;overflow:auto;border-radius:8px}#board{display:block;width:100%;height:100%}
#estimate,#real{pointer-events:none}text{text-anchor:middle;font-weight:bold}#land g:hover polygon{stroke:#18262e;stroke-width:5px}
#palette{font-size:12px;color:#466062;gap:5px}#palette span{display:inline-flex;align-items:center}i{width:11px;height:11px;margin-right:4px;border-radius:2px}
#location{display:block;min-height:1.6em;font-size:14px}
.own{color:#084f8c}.foe{color:#a84112}.key{margin-top:8px}.key b{display:inline-block;margin-right:9px}
#chance{color:white;background:#17494d;border-radius:9px;gap:5px;margin:0 0 10px;flex-wrap:nowrap;padding:12px 14px}
#chance strong{color:#ffda88;font-size:21px}#chance div{white-space:nowrap}#chance small{color:#e5f6f0}
#zones button{background:#f5f7f6;color:inherit;width:100%;margin:4px 0;border:1.5px solid transparent;text-align:left}
#zones button[aria-pressed=true]{border-color:#12665f;background:#e5f4ef}#zones strong{color:#0a5950;font-size:17px}
#zones button:hover{border-color:#458881}#zones .ends{gap:1px}#zones small{font-size:12px}
#actual{background:#fff1d9;margin-top:9px;padding:12px;border-radius:9px}#actual p{font-size:14px}
.errors{gap:4px;margin:6px 0}.errors span{padding:3px 5px;background:#fffdf6;border-radius:5px;font-size:13px}
table{border-collapse:collapse;width:100%}th,td{padding:6px 8px;border-bottom:1px solid #dfe7e8;text-align:right}
th:first-child,td:first-child{text-align:left}th{color:#3c6669;font-size:14px}tbody tr:last-child td{background:#e7f4ed;font-weight:600}
details{margin-top:10px}summary{font-weight:600}code{overflow-wrap:anywhere;font-size:12px}footer{font-size:14px}
@media(max-width:930px){main{padding:12px}.columns{grid-template-columns:1fr}#match{flex-basis:42%}#viewport{height:clamp(315px,85vw,550px)}
#zones{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px}th,td{padding:4px 3px;font-size:13px}}
@media(max-width:520px){body{font-size:14px}h1{font-size:23px}main{padding:8px}#viewer,#distribution,footer{padding:10px}
#match{flex-basis:50%}#query{flex:1;min-width:95px}nav{gap:5px}button,input,select{padding:6px 7px}
#lead,#error{flex-basis:48%}#count{margin-right:auto}#zoneTitle{font-size:14px}th,td{font-size:12px;padding:4px 1px}}
</style></head><body><main>
<header><h1>雾河 · 遭遇点预测</h1><label id="reveal"><input id="hide" type="checkbox"> 隐藏实战结果</label></header>
<p>独立开发图 · 第 10 批 · 预测从当前回合起 5 步内，本席与另一玩家的首次交锋。</p>
<nav aria-label="筛选观察帧">
<input id="query" type="search" placeholder="图号或图号/席位" aria-label="搜索图号或席位">
<select id="players" aria-label="人数"><option value="">全部人数</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select>
<select id="fog" aria-label="迷雾"><option value="">全部视野</option><option value="0">明图</option><option value="1">有雾</option></select>
<select id="lead" aria-label="实战提前量"><option value="">实战提前量</option>
<option value="1">第 1 步</option><option value="2">第 2 步</option><option value="3">第 3 步</option><option value="4">第 4 步</option><option value="5">第 5 步</option><option value="early">第 3～5 步</option><option value="0">窗口内未交锋</option></select>
<select id="error" aria-label="模型首选误差"><option value="">首选全部误差</option><option value="exact">双方精确命中</option><option value="hit">双方 3 格内命中</option><option value="miss">未命中</option><option value="near">最大误差 4～6 格</option><option value="far">最大误差 ≥7 格</option><option value="wrong">对手阵营不符</option></select>
</nav>
<div id="metrics"></div>
<nav aria-label="选择局面和回合"><select id="match" aria-label="图和席位"></select><select id="turn" aria-label="观察回合"></select>
<span id="count" aria-live="polite"></span><button id="prev">上一帧</button><button id="next">下一帧</button></nav>
<section id="viewer"><div class="line"><h2 id="headline"></h2><span id="scene"></span></div>
<div class="columns"><article>
<div id="viewport"><svg id="board" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="按行动前视野绘制的六角地图">
<g id="land"></g><g id="estimate"></g><g id="real"></g></svg></div>
<div class="line key"><span><b class="own">蓝 · 我方</b><b class="foe">橙 · 敌方</b>数字圆点为预测<span id="realLegend">，双色菱形为实战，先字标先手</span></span>
<label><input type="checkbox" id="zonesOn" checked> 预测圈</label>
<select id="zoom" aria-label="地图缩放"><option value="100">全图</option><option value="180">1.8 倍</option><option value="300">3 倍</option></select></div>
<p id="location"></p><div id="palette"></div>
<small>汉字圆点是可见单位。两个同号圆点组成一组预测，轮廓各向外扩 3 格。底图只含预测时已知信息，标记可覆盖未知格。缩放后可滚动地图。</small>
</article>
<aside><div id="chance"></div>
<div class="line"><select id="order" aria-label="排序方式"><option value="model">按模型顺序</option><option value="prob">按命中概率</option></select>
<select id="limit" aria-label="显示区域数量"><option value="1">首组</option><option value="2">前两组</option><option value="3" selected>前三组</option></select></div>
<div id="zones"></div>
<small>点选一组可突出轮廓。若 5 步内交锋，卡片上的概率表示对手正确、双方各在圈内的可能性。区域可重叠，概率不能相加。</small>
<section id="actual" aria-live="polite"></section>
</aside></div></section>
<section id="distribution"><h3>按实际提前量核对模型首选</h3>
<table><thead><tr><th>交锋</th><th>帧数</th><th>我方均差</th><th>敌方均差</th><th>对手正确</th><th>首选命中</th><th>前三命中</th></tr></thead><tbody id="table"></tbody></table>
<small>均差为各端点到实战位置的平均六角格距离，包含阵营猜错的帧。命中须对手正确，且我、敌两端各相距不超过 3 格。只统计当前筛选中的实战交锋帧。</small></section>
<footer><b>怎样读这张图</b>
<p>一步从我方回合开始，到下一次我方回合之前，包含对手的回应。首战按场上首次涉及本席的普通攻击或攻击技能计算，未命中也算，范围技能只取主目标。先手概率与预计时点以窗口内交锋为条件。</p>
<p>模型参考最近最多 3 个公开回合的兵力、相对位置、移动与地形，综合命中估计与距离评分，保留最多三组不同预测。页面可按各组的命中概率重新排序，筛选和统计始终使用模型原顺序。位置误差取双方距离的较大值。阵营按原席位编号，坐标从 0 起。</p>
<p>每席仅收录首战前的观察，最晚到第 32 回合。多帧可能指向同一场交锋，同一张图也有多个席位。帧数不等同于独立对局数。隐藏结果仅用于自行判断，离线文件仍包含复核数据。</p>
<details><summary>复核来源</summary><p>dev-10 公开观察及冻结预测 · <code>node scripts/mistvale-evolution-rendezvous-report.mjs --verify</code></p>
<div id="sources"></div></details></footer></main>`

export function render(data){
  const payload=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
  return template+'\n<script>\n'+[distance,compare,atlas,contactOverlay,viewer].map(f=>f.toString()).join('\n')+
    '\nviewer('+payload+')\n</script></body></html>\n'
}

// Bind the retained subset to the previously sealed, all-frame predictions
// and to the separate record of labels, without advancing a single turn.
export async function archive(){
  const {frames}=await import('./mistvale-evolution-rendezvous-observe.mjs')
  const {readForecast}=await import('./mistvale-evolution-rendezvous-forecast.mjs')
  const {outcomes}=await import('./mistvale-evolution-rendezvous-outcomes.mjs')
  const {packed}=await import('./mistvale-evolution-jobs.mjs')
  const {read}=await import('./mistvale-v13-auto-jobs.mjs')
  const group='dev-10',observed=frames(group),f=readForecast(group)
  const {dir,summary}=f,plan=read(join(dir,'plan.json'))
  assert.equal(digest(plan),summary.plan)
  assert.equal(plan.source,digest(observed.seal))
  assert.deepEqual([plan.horizon,plan.radius],[5,3])
  const raw=packed(join(dir,'predictions.json.gz'))
  assert.deepEqual(read(join(dir,'predictions.json')),{source:plan.source,data:digest(raw)})
  assert.equal(summary.predictions,digest(raw))
  assert.equal(raw.length,observed.seal.frames)
  const actual=outcomes(observed)
  assert.equal(summary.targets,digest(actual.seal))
  const lookup=new Map(raw.map(t=>[t.id+'@'+t.offset,t]))
  assert.equal(lookup.size,raw.length)
  let index=0
  for(const t of actual.set)for(const {offset,round,actual:event} of t.decisions){
    const predicted=lookup.get(t.id+'@'+offset)
    assert.equal(round,predicted.round)
    assert.deepEqual(f.rows[index++],{...predicted,actual:event})
  }
  assert.equal(index,f.rows.length)
  return prepare(observed,f)
}
export async function report({verify=false}={}){
  const data=await archive()
  const html=render(data)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html),'Changed rendezvous viewer')
  return {file,hash:digest(html),frames:data.decisions.length,contacts:data.truth.filter(Boolean).length}
}
if(import.meta.main)console.log(JSON.stringify(await report(parseArgs({options:{verify:{type:'boolean'}}}).values)))
