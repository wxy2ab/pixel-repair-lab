// Offline supplement. Keep the original two control games distinct from
// the best result across all historical attempts.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {dir as coverage} from './mistvale-evolution-vanguard-coverage.mjs'
import {collect} from './mistvale-evolution-vanguard-report.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {slotValue} from './mistvale-evolution-vanguard.mjs'

const revision=version([import.meta.url,'mistvale-evolution-vanguard-report.mjs',
  'mistvale-evolution-vanguard-followup.mjs','mistvale-evolution-vanguard.mjs','../games/mistvale/units.js'])
const id='45c06bbabc789bd08acff0d50a95be2d9a4012f7d3d8e9ee130fb92de87c4e22'
const count=(xs,f)=>xs.filter(f).length
function book(folder){
  const get=k=>read(join(folder,k+'.json'))
  const plan=get('plan'),rows=get('rows'),summary=get('summary')
  assert.equal(summary.hash,digest(rows))
  assert.equal(summary.plan??summary.key,digest(plan))
  return {plan,rows,summary}
}
function unit(t,x){
  assert.ok(M.unitTypes.includes(t.type))
  const u={side:0,type:t.type,branch:0},role=M.formation(u)
  const name=M.baseRank(u).name.zh
  assert.equal(t.screen,+['line','armor'].includes(role))
  assert.equal(t.ranged,+(t.reach>=3))
  assert.equal(t.left,x[6]-t.cost)
  assert.equal(t.stranded,+(t.left<x[7]))
  assert.ok(t.left>=0)
  const [n,front,fire,healer,hurt,pace]=x.slice(9,15)
  const [reach,urgent,delay]=x.slice(19,22)
  assert.equal(t.score,slotValue(t,{n,front,fire,healer,hurt,pace,reach,urgent,delay}))
  return {...t,role,name}
}
const vector=t=>[t.hp,t.mp,t.reach,t.power,t.heal,t.fly,t.screen,t.ranged,t.magic,t.cost,
  t.left,t.stranded,t.refill,t.eta,t.score]

function supplement(dir,r,key,task,t){
  const {link,data}=packed(join(dir,'games',r.id+'.json.gz'))
  assert.equal(link,digest([digest([key,task]),data]))
  assert.equal(link,r.link)
  assert.equal(data.hash,r.result.hash)
  assert.equal(r.result.win,r.result.winner===t.seat)
  const [a]=data.events
  assert.equal(a.stage,'vanguard')
  assert.equal(a.round,r.first)
  const edits=data.events.filter(e=>e.stage==='second')
  assert.equal(edits.length,+!!r.second)
  if(!r.second){
    assert.deepEqual(r.result,t.history.at(-1).result)
    return null
  }
  const {offset,round,before,after,x}=edits[0]
  assert.deepEqual({offset,round,before,after},r.second)
  assert.equal(x.length,73)
  assert.equal(round,x[0])
  assert.ok(round>r.first&&round<=7)
  assert.deepEqual(x.slice(28,43),vector(before))
  assert.deepEqual(x.slice(43,58),vector(after))
  assert.deepEqual(x.slice(58),vector(after).map((v,i)=>v-vector(before)[i]))
  assert.notEqual(before.type,after.type)
  assert.notEqual(data.hash,t.history.at(-1).result.hash)
  return {offset,round,before:unit(before,x),after:unit(after,x),x:x.slice(0,28)}
}
export function followup(){
  const source=book(join(coverage,'first-5')),dir=join(coverage,'next',id)
  const next=book(dir),{plan,summary:s}=next,first=collect(5)
  assert.equal(s.key,id)
  assert.equal(plan.source,source.summary.hash)
  assert.equal(first.plan.data,plan.source)
  assert.equal(plan.tasks.length,next.rows.length)
  assert.equal(s.tried,next.rows.length)
  const lookup=new Map(plan.tasks.map((task,j)=>{
    const r=next.rows[j]
    assert.equal(r.id,task.i+'-'+task.seat)
    return [r.id,{r,task}]
  }))
  assert.equal(lookup.size,s.tried)
  const archive=[]
  const rows=source.rows.map((t,n)=>{
    const key=t.i+'-'+t.seat,u=first.rows[n],pair=lookup.get(key)
    const {i,seat,players,offer,index,history}=u
    assert.equal(key,i+'-'+(seat-1))
    const prior=t.previous?.result??null,base=history[u.before],one=history.at(-1)
    const {r,task}=pair??{}
    let second=null
    if(r){
      assert.ok(offer&&(!t.best||t.accepted))
      assert.equal(r.first,offer.round)
      assert.equal(task.link,t.history.at(-1).link)
      assert.deepEqual(r.previous,t.best)
      assert.equal(r.accepted,r.result.win&&(!t.best||preferred(t.best.result,r.result)===r.result))
      second=supplement(dir,r,s.key,task,t)
      if(r.accepted)assert.ok(second)
    }
    const best=r?.accepted?{result:r.result,source:'second',link:r.link}:t.best
    archive.push({id:key,best})
    const tag=!offer?'none':!r?t.best&&!t.accepted?'saved':'late':!second?'miss':
      r.accepted?t.best?'better':'new':r.result.win?'tie':one.win?'loss':'open'
    const pairName=o=>o?o.before.name+' → '+o.after.name:''
    return {i,seat,players,index,offer,second,tag,base,prior,one,two:r?.result??null,
      best:best?.result??null,firstKept:t.accepted,firstName:pairName(offer),secondName:pairName(second)}
  })
  assert.equal(archive.length,540)
  assert.equal(digest(archive),s.book)
  assert.deepEqual(read(join(dir,'best.json')),archive)
  assert.deepEqual(read(join(dir,'remaining.json')),archive.filter(t=>!t.best).map(t=>t.id))
  const tags=Object.fromEntries(['new','better','tie','loss','open','miss','none','saved','late'].map(k=>[k,count(rows,t=>t.tag===k)]))
  assert.equal(tags.new,s.added)
  assert.equal(tags.better,s.improved)
  assert.equal(count(rows,t=>t.second),s.changed)
  assert.equal(s.changed+tags.miss,s.tried)
  assert.equal(count(rows,t=>t.best),s.solved)
  assert.equal(rows.length-s.solved,s.remaining)
  assert.equal(first.total.solved+s.added,s.solved)
  assert.equal(count([...Map.groupBy(rows,t=>t.i).values()],g=>g.every(t=>t.best)),s.all)
  return {plan:{revision,key:s.key,source:plan.source,first:first.plan,hash:s.hash,book:s.book},
    total:{initial:first.total.initial,first:first.total.solved,solved:s.solved,remaining:s.remaining,
      all:s.all,tried:s.tried,changed:s.changed,tags},rows}
}
function view(data){
  const $=id=>document.getElementById(id)
  const {rows,total:t}=data
  const labels={new:'首次胜出',better:'刷新旧胜',loss:'由胜转败',tie:'胜局未提升',open:'两次均未胜',
    miss:'未产生替换',late:'窗口内无招募',saved:'沿用已有胜局',none:'未换第一笔'}
  const priority=Object.keys(labels)
  const metrics=[['all','全部席位',rows.length],['changed','第二次换兵',t.changed],['new','首次胜出',t.tags.new],
    ['better','刷新旧胜',t.tags.better],['loss','由胜转败',t.tags.loss],['skip','未换第二笔',rows.length-t.changed]]
  const title=u=>'图 '+u.i+' · 第 '+u.seat+' 席'
  const badge=u=>'<b class="pill '+u.tag+'">'+labels[u.tag]+'</b>'
  const reason=u=>({
    none:'第一轮没有产生换兵提议，没有可延续的换兵轨迹。',
    saved:'已有胜局，第一轮换兵没有刷新最佳成绩。这条分支按规则停止。',
    late:u.offer?.round===7?'第一次换兵已在第 7 回合，后续没有符合条件的回合。':
      '第一次换兵后的下一回合起，至第 7 回合都没有己方招募。同回合继续招募不计入本轮。',
    miss:'第一轮换兵后有符合时间条件的招募，但决策器没有给出可替换提议。轨迹与第一轮完全相同。存档未记录具体拒绝原因。',
    new:'此前历次尝试均未获胜。保留第一次换兵再换一次后，首次找到胜局。',
    better:'第二次换兵刷新了第一轮留下的胜局。'+(u.two&&u.one.rounds>u.two.rounds?'提前 '+(u.one.rounds-u.two.rounds)+' 回合获胜。':''),
    tie:'第二次换兵仍获胜，但没有比第一轮更快获胜或在同回合减少损失。',
    open:'两次换兵都没有找到胜局。',loss:'第二次换兵使上轮胜局落败，继续保留第一轮胜局。'
  })[u.tag]
  $('stamp').textContent='训练批次 0–4　/　180 张地图'
  $('intro').textContent='已有胜局的席位从 '+t.initial+' 个增至第一轮的 '+t.first+' 个，第二轮达到 '+t.solved+
    ' 个。'+t.all+' 张地图的所有席位均已找到胜法，仍有 '+t.remaining+' 个席位未胜。'
  $('metrics').innerHTML=metrics.map(([k,label,n])=>'<button data-k="'+k+'"><span>'+label+'</span><strong>'+n+'</strong></button>').join('')
  $('filter').innerHTML=metrics.map(([k,label,n])=>'<option value="'+k+'">'+label+' · '+n+'</option>').join('')+
    priority.filter(k=>!metrics.some(([p])=>k===p)).map(k=>'<option value="'+k+'">'+labels[k]+' · '+t.tags[k]+'</option>').join('')
  function unit(a){
    return '<div class="pick"><b>'+a.name+'</b><span>'+a.cost+' 金，余 '+a.left+' 金</span></div>'+
      '<p class="form">'+(a.screen?'有掩护资格':'无掩护资格')+' · 射程 '+a.reach+
      (a.magic?' · 魔法':'')+(a.heal?' · 治疗 '+a.heal:'')+'</p>'
  }
  function card(p,second){
    return '<article class="unit '+(second?'try':'')+'"><h2>'+(second?'第二次换兵':'第一次换兵')+
      '</h2>'+(p?'<p class="fine">第 '+p.round+' 回合 · 全局第 '+(p.offset+1)+' 条指令 · 手头 '+p.x[6]+
        ' 金</p>'+unit(p.before)+'<div class="arrow">↓　改为</div>'+unit(p.after)+
        '<p class="cash">阵容分 '+p.before.score.toFixed(2)+' → '+p.after.score.toFixed(2)+'</p>'+
        '<p class="fine">招募前有 '+p.x[9]+' 名队员，能掩护 '+p.x[10]+' 名，射程至少 3 格 '+p.x[11]+' 名，治疗 '+p.x[12]+' 名。</p>':
        '<p class="empty">本轮未换兵</p>')+'</article>'
  }
  function line(label,g,selected=false){
    const result=!g?'—':g.win?'胜利':g.timeout?'超时':g.winner==null?'未胜':'负于第 '+(g.winner+1)+' 席'
    return '<tr class="'+(selected?'attempt':'')+'"><th>'+label+'</th><td class="'+(g?.win?'win':'')+'">'+result+'</td>'+
      [g?.rounds,g?.losses,g?.hash.slice(0,8)].map(v=>'<td>'+(v??'—')+'</td>').join('')+'</tr>'
  }
  let list=[],current
  function story(){
    const u=current
    $('prev').disabled=list.indexOf(u)<=0
    $('next').disabled=!u||list.indexOf(u)===list.length-1
    $('title').textContent=u?title(u):'没有匹配的席位'
    if(!u){$('story').innerHTML='<p>请调整筛选条件。</p>';return}
    $('story').innerHTML='<div class="meta">'+badge(u)+'<span>'+u.players+' 方 · 批次 '+u.index+'</span></div>'+
      '<p class="lead">'+reason(u)+'</p><div class="twins">'+card(u.offer,false)+card(u.second,true)+'</div>'+
      '<p class="fine">第二次换兵沿用第一次的选择，之后重新决策。战列与重甲能为相邻、比自己离攻击者远一格的队友挡物理远攻。掩护资格不等于实际挡过，魔法不受影响。阵容分只用于候选排序。</p>'+
      '<section><h2>同一席位的结果</h2><div class="scroll"><table><thead><tr><th>方案</th><th>结局</th><th>回合</th><th>己方损失</th><th>轨迹</th></tr></thead><tbody>'+
      line('换兵前历史最佳',u.prior)+line('原招募对照',u.base)+line(u.firstKept?'只换第一笔 · 当时最佳':'只换第一笔',u.offer?u.one:null)+
      line('两次都换',u.second?u.two:null)+line('最终保留的胜局',u.best,true)+'</tbody></table></div>'+
      '<p class="fine">历史最佳只计胜局。先选回合更短的，同回合选损失更少的。横线表示无胜局或未执行该方案。席位从 1 开始。</p></section>'+
      '<details><summary>哪些席位进入第二轮？</summary><p>只延续此前未赢过或第一轮刷新了胜局的分支。第一次换兵后下一个回合起，至第 7 回合为止，需要再次出现己方招募。符合条件的 '+t.tried+' 席中，实际改动 '+t.changed+' 席。第二次换兵可以跳过没有提议的招募。这些已选训练局不能用于估计随机地图胜率。</p>'+
      '<code>第一轮 '+data.plan.source+'<br>第二轮 '+data.plan.hash+'<br>最终保留 '+data.plan.book+'</code></details>'
  }
  function render(){
    const q=$('query').value.trim(),filter=$('filter').value,p=$('players').value
    list=rows.filter(u=>(filter==='all'||filter===u.tag||filter==='changed'&&u.second||filter==='skip'&&!u.second)&&
      (p==='all'||+p===u.players)&&(!q||(/^\d+(\/\d+)?$/.test(q)?String(u.i)===q||u.i+'/'+u.seat===q:
        u.firstName.includes(q)||u.secondName.includes(q)))).sort((a,b)=>priority.indexOf(a.tag)-priority.indexOf(b.tag))
    if(!list.includes(current))current=list[0]
    $('count').textContent='找到 '+list.length+' 席'
    for(const b of $('metrics').children)b.setAttribute('aria-pressed',String(b.dataset.k===filter))
    $('list').innerHTML=list.map((u,i)=>'<button data-i="'+i+'" aria-current="'+(u===current)+'"><span>'+
      title(u)+badge(u)+'</span><small>'+(u.secondName?'② '+u.secondName:u.firstName?'① '+u.firstName:'无换兵提议')+'</small></button>').join('')
    story()
    const active=$('list').querySelector('[aria-current=true]')
    if(active)$('list').scrollTop=active.offsetTop-6
  }
  function reset(){
    $('filter').value='all';$('query').value='';$('players').value='all'
  }
  function select(i){
    if(!list[i])return
    current=list[i];render()
  }
  $('metrics').onclick=e=>{const b=e.target.closest('button');if(b){reset();$('filter').value=b.dataset.k;current=null;render()}}
  $('list').onclick=e=>{const b=e.target.closest('button');if(b)select(+b.dataset.i)}
  for(const k of ['filter','players','query'])$(k).oninput=()=>{current=null;render()}
  $('reset').onclick=()=>{reset();current=null;render()}
  $('prev').onclick=()=>select(list.indexOf(current)-1)
  $('next').onclick=()=>select(list.indexOf(current)+1)
  render()
}

const css=`
*{box-sizing:border-box}
:root{font-family:"Microsoft YaHei","PingFang SC",system-ui,sans-serif;color:#1c3536;background:#f3f2ea;line-height:1.55;font-size:15px;font-variant-numeric:tabular-nums}
body{margin:0}button,input,select{font:inherit;color:inherit;min-width:0}button{cursor:pointer;border:none;background:none}button:disabled{opacity:.4;cursor:auto}
button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #cf8936;outline-offset:-2px}
header{background:#123b3c;color:#fff8e9;padding:25px max(4vw,calc((100% - 1230px)/2)) 24px;border-top:4px solid #d5a55b}
header small{display:flex;align-items:center;gap:12px;letter-spacing:2px;color:#f4ca83}header svg{width:25px;height:25px}
h1{margin:8px 0 0;font-family:Georgia,"Songti SC","SimSun",serif;font-size:clamp(27px,3vw,38px);letter-spacing:1px}
header p{color:#cee1dc;margin:5px 0 18px}#metrics{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
#metrics button{text-align:left;border-radius:8px;padding:8px 15px;background:#214f4f;color:#dbebe5}
#metrics button:hover{background:#366363}#metrics button[aria-pressed=true]{background:#f1cf92;color:#193837}
#metrics strong{font:600 26px Georgia,serif;display:block;margin-top:4px}#metrics span{font-size:13px}
main{max-width:1230px;width:92%;margin:22px auto;display:grid;grid-template-columns:305px minmax(0,1fr);gap:22px;align-items:start}
nav,.paper{min-width:0;border:1px solid #d9dcd2;background:#fffefa;border-radius:12px}
nav{position:sticky;top:12px;padding:14px}nav label,nav select,nav input{display:block;width:100%}
input,select{padding:8px;border:1px solid #ccd5cf;background:#fff;border-radius:6px;font-size:14px}
.grid{display:grid;grid-template-columns:1fr 82px;gap:8px;margin:8px 0}
#list{position:relative;max-height:calc(100vh - 265px);min-height:108px;overflow:auto;scrollbar-width:thin}
#list button{display:block;width:100%;padding:11px 9px;text-align:left;border-top:1px solid #e4e9e4;border-radius:6px}
#list button:hover{background:#edf4ef}#list button[aria-current=true]{background:#dcebe5;box-shadow:inset 3px 0 #1d7065}
#list span,.split,.side,.meta{display:flex;align-items:center;justify-content:space-between;gap:8px}
#list span{font-size:14px;font-weight:600}#list small{display:block;color:#526964;margin-top:4px}
nav .split{margin:10px 0;font-size:13px;color:#5d6b69}#reset,#pair{color:#11665f;text-decoration:underline}
.paper{padding:22px 26px}.controls button{padding:6px 10px;border:1px solid #becfc8;border-radius:6px;margin-left:5px}
h2,h3{margin:0}h2{font-size:18px}#title{font-size:23px}h2 span,.meta,.fine,.side,.trade,dt{color:#586e6b;font-size:13px;font-weight:400}
h2 span{margin-left:10px}.meta{justify-content:flex-start;margin-top:6px}
.pill{font-size:12px;padding:3px 7px;border-radius:6px;white-space:nowrap;background:#e9edea;color:#48635f}
.new,.win{color:#09685a}.new{background:#c9eee4}.better{color:#805006;background:#fae5bf}.open{background:#f8e6e3;color:#923d2f}
.lead{background:#f5f3eb;border-left:3px solid #c9a15c;padding:10px 12px;margin:16px 0 22px}
h2+p{margin:6px 0 12px}.twins{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.unit{background:#f6f6f1;border:1px solid #dde1d8;border-top:4px solid #958d7a;border-radius:9px;padding:14px 18px}
.try{background:#eef7f3;border-color:#c9e2da;border-top-color:#218171}
.side b{font-size:15px}h3{font-size:24px;margin:7px 0 2px}.form{font-size:14px;margin:0;color:#49645f}
.cash{margin:9px 0;font-size:13px}.cash b{color:#89550d;font-size:17px}
dl{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin:11px 0;border-block:1px solid #d7dfda;padding:10px 0}
dd{font-size:17px;margin:0;font-weight:600}.finish{margin-top:8px}.finish strong{font-size:19px}
.pick{display:flex;gap:10px;flex-wrap:wrap;align-items:baseline}.pick b{font-size:19px}.pick span{font-size:14px;color:#765012}.arrow{font-size:13px;color:#627572;margin:10px 0}.loss{background:#f8e6e3;color:#923d2f}
section{margin:24px 0 16px}.roles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.roles div{display:grid;background:#f5f5f0;padding:10px 13px;border-radius:8px}.roles span{font-size:13px;color:#586e6b}
.roles strong{color:#126359}.fine{margin:10px 0}aside{background:#fcf2dd;padding:13px;border-radius:7px;font-size:14px}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;white-space:nowrap;font-size:14px;margin-top:10px}
th,td{padding:9px 10px;text-align:right;border-bottom:1px solid #e3e7e3}th:first-child{text-align:left}
thead th{color:#546965;font-weight:500}tbody th{font-weight:500}.attempt{background:#edf6f1}
td.win{font-weight:700}th small{color:#166b60;margin-left:8px}
details{border-top:1px solid #d4dfd8;padding:12px 0 0;color:#536a67;font-size:14px}summary{cursor:pointer}
code{font-size:12px;overflow-wrap:anywhere}
@media(max-width:960px){main{grid-template-columns:235px minmax(0,1fr);gap:12px}.paper{padding:15px}.unit{padding:10px}.twins{gap:8px}}
@media(max-width:780px){main{display:block}nav{position:static;margin-bottom:12px}#list{max-height:132px}#metrics{grid-template-columns:repeat(3,1fr)}
header{padding:16px 4%}#metrics button{padding:6px 10px}#metrics strong{font-size:22px}
.controls button{padding:5px 8px;font-size:13px}#title{font-size:19px}.roles{gap:4px}.roles div{padding:8px 5px;font-size:13px}}
@media(max-width:550px){.twins{grid-template-columns:1fr}.unit{padding:13px}.paper{padding:14px 12px}h2 span{display:block;margin:2px 0}header small{letter-spacing:1px}}
`

function render(data){
  const json=JSON.stringify(data).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>迷雾谷 · 第二次换兵复盘</title><style>${css}</style></head><body>
<header><small><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4L15 2L26 4V15Q25 23 15 28Q5 23 4 15Z M10 18L15 9L20 18M15 10V23"/></svg>迷雾谷　训练复盘　<span id="stamp"></span></small>
<h1>保留第一次换兵，再换一次有用吗？</h1><p id="intro"></p><div id="metrics"></div></header>
<main><nav aria-label="查找训练局"><input id="query" type="search" placeholder="图号 / 席位或兵种名，如 5/3" aria-label="查找图号或兵种">
<div class="grid"><select id="filter" aria-label="结果"></select><select id="players" aria-label="参战方"><option value="all">全部</option><option value="2">双方</option><option value="3">三方</option><option value="4">四方</option></select></div>
<div class="split"><span id="count"></span><button id="reset">清空筛选</button></div><div id="list"></div></nav>
<div class="paper"><div class="split"><h2 id="title"></h2><div class="controls"><button id="prev">上一席</button><button id="next">下一席</button></div></div><div id="story"></div></div></main>
<script>(${view.toString()})(${json})</script></body></html>`
}

export function report({verify=false}={}){
  const data=followup(),{plan,total}=data,key=digest(plan)
  const folder=join(root,'training/mistvale/evolution/vanguard-followup-report',key)
  const file=join(folder,'Mistvale-Vanguard-Followup.html')
  const html=render(data).replaceAll('\r\n','\n')
  const summary={key,total,hash:digest(html),bytes:Buffer.byteLength(html)}
  if(!verify)mkdirSync(folder,{recursive:true})
  write(folder,'plan',plan,verify)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8').replaceAll('\r\n','\n')),summary.hash)
  write(folder,'summary',summary,verify)
  return {file,data,summary}
}

async function checkBrowser(file,{rows,total}){
  const {chromium}=await import('@playwright/test')
  let browser
  for(const channel of [undefined,'chrome','msedge']){
    try{browser=await chromium.launch({channel});break}
    catch(e){if(!/executable doesn't exist|distribution .* is not found/i.test(e.message))throw e}
  }
  assert.ok(browser,'Missing Chromium')
  try{
    const page=await browser.newPage({offline:true,viewport:{width:1366,height:880}}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
    await page.goto(pathToFileURL(file).href)
    const size=()=>page.locator('#list button').count()
    assert.equal(await page.evaluate(()=>navigator.onLine),false)
    assert.equal(await size(),rows.length)

    const u=rows.find(u=>u.second)
    await page.fill('#query',u.i+'/'+u.seat)
    assert.equal(await size(),1)
    assert.equal(await page.locator('#story tbody tr').count(),5)
    assert.deepEqual(await page.locator('.pick b').allTextContents(),
      [u.offer.before.name,u.offer.after.name,u.second.before.name,u.second.after.name])
    assert.equal(await page.locator('tbody tr:last-child td:last-child').textContent(),u.best?.hash.slice(0,8)??'—')
    for(const [k,n] of Object.entries({changed:total.changed,skip:rows.length-total.changed})){
      await page.click('#metrics [data-k="'+k+'"]')
      assert.equal(await size(),n)
    }
    for(const [k,n] of Object.entries(total.tags)){
      await page.selectOption('#filter',k)
      assert.equal(await size(),n)
      if(n){
        assert.ok((await page.locator('.lead').textContent()).length>10)
        assert.equal(await page.locator('.pick').count(),['miss','saved','late'].includes(k)?2:k==='none'?0:4)
      }
    }
    await page.click('#reset')
    const title=await page.textContent('#title')
    await page.click('#next')
    await page.click('#prev')
    assert.equal(await page.textContent('#title'),title)
    await page.setViewportSize({width:390,height:844})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    return browser.version()
  }finally{await browser.close()}
}

if(import.meta.main){
  const {values:v}=parseArgs({options:{browser:{type:'boolean'},verify:{type:'boolean'}}})
  const {file,summary,data}=report({verify:v.verify})
  const browser=v.browser?await checkBrowser(file,data):null
  console.log(JSON.stringify({file,browser,total:summary.total}))
}
