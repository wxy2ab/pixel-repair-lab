import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {save,read,digest} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {load} from './mistvale-evolution-role-study.mjs'
import {home} from './mistvale-evolution-role-plans.mjs'

export function merged(){
  const M=runtime()
  const {cases}=load()
  const results=read(join(home,'summary.json'))
  return results.map(summary=>{
    const rows=read(join(home,summary.i+'.json'))
    assert.equal(digest(rows),summary.hash)
    const c=cases.find(t=>t.id==='7-'+summary.i)
    const {own,foes}=c.moves[0].matrix
    const name=id=>[...own,...foes].find(u=>u.id===id).name+' #'+id
    const choices=rows.map((r,i)=>{
      const {action:a,score,planDelta,cost,special}=r
      const menu=r.choices.map(({action:t,gain,cost,score,delta,spCost})=>({
        text:t?name(t.id)+' → '+name(t.target)+' · '+M.skills[t.skill].name.zh:'不追加施法',
        score,delta,spCost,gain:gain?.net??0,cost:cost?.net??0,
        offense:gain?.offense??0,prevented:gain?.prevented??0
      }))
      return {place:'('+a.x+', '+a.y+(a.z?', '+a.z:'')+')',score,planDelta,cost,special,menu,i}
    })
    return {title:c.title,source:c.source,choices,...summary}
  })
}
function display(cases){
  const el=id=>document.getElementById(id)
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const fmt=x=>!Number.isFinite(x)?'—':Math.abs(x)<1e-7?'0':(x>0?'+':'')+x.toFixed(2)
  const n=x=>'<b class="'+(x>1e-7?'good':x< -1e-7?'bad':'')+'">'+fmt(x)+'</b>'
  let scene,selected
  function choose(i){
    selected=i
    const r=scene.choices[i]
    for(const b of el('list').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.value===i))
    el('tile').textContent=r.place+' · 移力 '+r.cost+(i===0?' · 原步':'')
    el('score').innerHTML='仅移动 '+n(r.score)+(r.special?'　特殊格，需先结算事件。':'　允许追加一次施法 '+n(r.menu[0].score)+'　相对原步方案 '+n(r.planDelta))
    el('why').textContent=r.special?'此落点未进行施法估分。':r.menu.length===1?'当前没有可预演的增减益。':(r.menu.length-1)+' 种施法方案。技能收益已含增加输出和减少威胁两项。'
    el('details').innerHTML=r.menu.map(t=>'<tr><td>'+esc(t.text)+'<small>'+t.spCost+' 技能点</small></td><td>'+n(t.offense)+'</td><td>'+n(t.prevented)+'</td><td>'+n(t.gain)+'</td><td>'+n(t.cost)+'</td><td>'+n(t.delta)+'</td><td>'+n(t.score)+'</td></tr>').join('')
    el('table').hidden=r.special
  }
  function sort(){
    const key=r=>r.special?-Infinity:el('sort').value==='spell'?r.menu[0].delta:r.menu[0].score
    const rows=el('sort').value==='original'?scene.choices:scene.choices.toSorted((a,b)=>key(b)-key(a)||a.cost-b.cost)
    el('list').innerHTML=rows.map(r=>'<button value="'+r.i+'"><span>'+r.place+(r.i===0?' 原步':'')+'</span>'+n(r.menu[0]?.delta)+n(r.menu[0]?.score)+'</button>').join('')
    choose(selected)
    const hot=el('list').querySelector('[aria-pressed=true]')
    el('list').scrollTop=hot.offsetTop-el('list').offsetTop
  }
  function start(){
    scene=cases[+el('case').value]
    el('source').textContent=scene.source+'　·　'+scene.evaluated+' / '+scene.total+' 个落点可比较　·　'+scene.casts+' 种施法　·　'+scene.improved+' 个落点有正收益'
    selected=0
    sort()
  }
  el('case').innerHTML=cases.map((c,i)=>'<option value="'+i+'">'+esc(c.title)+'</option>').join('')
  el('list').onclick=e=>{const b=e.target.closest('button');if(b)choose(+b.value)}
  el('case').onchange=start
  el('sort').onchange=sort
  el('reset').onclick=()=>{selected=0;sort()}
  start()
}
export function render(cases){
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';base-uri 'none'">
<title>雾河战记 · 走位与施法</title><style>
*{box-sizing:border-box}body{margin:0;background:#edf2f2;color:#162c35;font:14px/1.55 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
header{background:#102f3c;color:white;border-bottom:3px solid #e0bc71}header div,main,footer{width:min(96%,1410px);margin:auto}
header div{padding:18px 0;display:flex;gap:14px;align-items:center;flex-wrap:wrap}h1,h2{margin:0;font-size:20px}h1{margin-right:auto}
small{display:block;color:#587075;font-size:12px}select,button{font:inherit;background:white;padding:7px;border-radius:7px;border:1px solid #ccd9db;color:#102f3c;cursor:pointer;max-width:100%}
main{display:grid;grid-template-columns:minmax(285px,25%) minmax(0,1fr);gap:14px;margin-top:17px}
section{min-width:0;background:white;padding:15px;border-radius:12px}#list{max-height:63vh;overflow:auto}
#list button,.cols{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:6px;width:100%;text-align:right;padding:9px}
#list button{text-align:right;border:none;border-radius:4px;border-bottom:1px solid #edf2f2}
#list button:hover{background:#edf2f2}#list button[aria-pressed=true]{background:#dbf1ec;box-shadow:inset 4px 0 #007461}
span{text-align:left}.cols,#why,footer{color:#50696d;font-size:13px}.good{color:#007461}.bad{color:#a43124}footer{padding:16px 0}
#table{overflow:auto;max-height:62vh}table{width:100%;font:inherit;border-spacing:0;text-align:right}td,th{padding:10px 7px;border-bottom:1px solid #dee8e7;white-space:nowrap}
th{position:sticky;top:0;background:#eff5f4}td:first-child,th:first-child{text-align:left}
tbody tr:first-child{background:#ecf9f4}#score{font-size:16px}#source{font-size:13px;color:#d1e5e9}
@media(max-width:960px){main{grid-template-columns:1fr}#list{max-height:165px}section{padding:10px}header div{gap:8px}h1{width:100%}table{font-size:13px}}
</style><header><div><h1>雾河战记　/　走位与施法</h1><select id="case" aria-label="局面"></select><span id="source"></span></div></header>
<main><section><select id="sort" aria-label="排序"><option value="spell">按施法净收益</option><option value="score">按综合分</option><option value="original">按原顺序</option></select>
<button id="reset">回到原步</button><div class="cols"><span>落点</span><div>施法净值</div><div>综合分</div></div><div id="list"></div></section>
<section><h2 id="tile"></h2><p id="score"></p><p id="why"></p>
<div id="table"><table><thead><tr><th>施法者 → 目标</th><th>增加输出</th><th>减少威胁</th><th>技能收益</th><th>行动代价</th><th>施法净值</th><th>综合分</th></tr></thead><tbody id="details"></tbody></table></div></section></main>
<footer>固定已知视野，移动后允许任意一名可行动友军追加一次增益或减益。施法净值等于技能收益加上带符号的行动代价。综合分等于仅移动的攻防差加施法净值。原步也允许追加一次施法。分数按当前原地交锋预估，不含下一回合技能点价值。所有组合只做静态估算。</footer>
<script>(${display.toString()})(${JSON.stringify(cases).replaceAll('<','\\u003c')})</script></html>`
}
if(import.meta.main){
  const {values}=parseArgs({options:{verify:{type:'boolean'}}})
  const path=join(home,'走位与施法.html'),html=render(merged())
  if(!values.verify&&!existsSync(path))save(path,html)
  assert.equal(digest(readFileSync(path,'utf8')),digest(html))
  console.log(path,Buffer.byteLength(html))
}
