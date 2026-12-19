// Offline, retrospective training report. The decision data stop at the
// recorded recruitment offer. Outcome history is used for display only.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {dir as coverage,stats} from './mistvale-evolution-vanguard-coverage.mjs'
import {dir as home} from './mistvale-evolution-vanguard-data.mjs'
import {slotValue} from './mistvale-evolution-vanguard.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'

const revision=version([import.meta.url,'mistvale-evolution-vanguard.mjs','mistvale-evolution-vanguard-coverage.mjs',
  'mistvale-evolution-vanguard-data.mjs','mistvale-evolution-joint-compare.mjs','../games/mistvale/units.js'])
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
function convert(t,r){
  for(const k of ['i','seat','j','key','players','index'])assert.equal(t[k],r[k])
  const latest=t.history.at(-1)
  assert.equal(latest.source,'vanguard')
  assert.equal(latest.link,r.link)
  assert.deepEqual(latest.result,r.candidate)
  assert.deepEqual(t.history[r.before].result,r.control)
  const {candidate:c,control:b}=r
  const accepted=c.win&&(!t.previous||preferred(t.previous.result,c)===c)
  assert.equal(accepted,t.accepted)
  assert.deepEqual(t.best,accepted?latest:t.previous)
  const history=t.history.map(({source,step,edit,result})=>{
    assert.match(result.hash,/^[a-f0-9]{64}$/)
    assert.equal(result.win,result.winner===t.seat)
    return {source,step,edit:edit&&{round:edit.round,kind:edit.kind,proposal:edit.proposal},...result}
  })
  let offer=null
  if(r.offer){
    const {x,before,after,round,offset}=r.offer
    assert.ok(x.length===73&&x.every(Number.isFinite))
    assert.equal(x[0],round)
    assert.equal(x[1],t.players)
    assert.deepEqual(x.slice(28,43),vector(before))
    assert.deepEqual(x.slice(43,58),vector(after))
    assert.deepEqual(x.slice(58),vector(after).map((v,i)=>v-vector(before)[i]))
    assert.notEqual(before.type,after.type)
    assert.notEqual(b.hash,c.hash)
    offer={round,offset,x:x.slice(0,28),before:unit(before,x),after:unit(after,x)}
  }else assert.deepEqual(b,c)
  const tag=accepted?(t.previous?'better':'new'):!t.best?'open':'kept'
  const pairs=offer?offer.before.name+' → '+offer.after.name:''
  const unique=new Set(history.map(t=>t.hash)).size
  return {i:r.i,seat:r.seat+1,index:r.index,key:r.key,players:r.players,offer,pairs,tag,history,
    before:r.before,unique,previous:t.previous?.result??null,best:t.best?.result??null,
    gain:!b.win&&c.win,loss:b.win&&!c.win}
}
export function collect(until=3){
  assert.ok(Number.isSafeInteger(until)&&until>=1&&until<=5)
  const archive=book(join(coverage,'first-'+until))
  const {plan,summary}=archive
  assert.equal(plan.until,until)
  assert.deepEqual(stats(archive.rows),summary.total)
  const offers=[]
  for(let i=0;i<until;i++){
    const source=book(join(home,'search-'+i))
    assert.equal(source.plan.index,i)
    assert.equal(source.summary.hash,plan.sources[i])
    assert.equal(source.rows.length,108)
    for(const [j,r] of source.rows.entries()){
      assert.equal(r.j,j);assert.equal(r.index,i)
      offers.push(r)
    }
  }
  assert.equal(offers.length,archive.rows.length)
  const rows=archive.rows.map((t,j)=>convert(t,offers[j]))
  const total={...summary.total,offers:count(rows,t=>t.offer),gain:count(rows,t=>t.gain),loss:count(rows,t=>t.loss)}
  assert.equal(count(rows,t=>t.tag==='new'),total.added)
  assert.equal(count(rows,t=>t.tag==='better'),total.improved)
  assert.equal(count(rows,t=>t.tag==='open'),total.remaining)
  assert.equal(new Set(rows.map(t=>t.i+'/'+t.seat)).size,rows.length)
  return {plan:{revision,source:summary.key,data:summary.hash,sources:plan.sources,until},
    total,rows}
}

function view(data){
  const $=id=>document.getElementById(id)
  const {rows,total}=data
  const tags={new:'首次胜出',better:'刷新胜局',open:'仍未胜出',kept:'保留旧胜'}
  const roles={armor:'重甲',line:'战列',rider:'骑乘',wing:'飞行',bow:'弓手',mend:'治疗',spell:'术法',blade:'剑士'}
  const modes={shared:'基础方案',now:'立即接管',defer:'延迟接管',original:'原始策略',purchase:'更换采购',
    refine:'局部再搜',stalled:'停滞重搜',reopen:'重开分支',vanguard:'本轮换兵'}
  const kinds={'edit-army':'招募','edit-strike':'攻击','edit-axis':'行军','edit-hireHero':'雇佣英雄',
    'edit-capital':'主城','edit-build':'建造','edit-upgrade':'升级','edit-train':'训练',
    'edit-levelHero':'英雄升级','edit-promote':'晋升','edit-bond':'羁绊'}
  const metrics=[['all','全部席位',total.seats],['new','首次胜出',total.added],
    ['better','刷新胜局',total.improved],['gain','由败转胜',total.gain],
    ['loss','由胜转败',total.loss],['open','仍未胜出',total.remaining]]
  const id=t=>t.i+'/'+t.seat
  const title=t=>'图 '+t.i+' · 第 '+t.seat+' 席'
  const delta=v=>v>0?'+'+v:String(v)
  const result=(g,t)=>g.win?'胜利':g.timeout?'超时':g.winner==null?'未胜':'负于第 '+(g.winner+1)+' 席'
  const badge=t=>'<b class="pill '+t.tag+'">'+tags[t.tag]+'</b>'
  const cmp=(a,b)=>Number(b.tag==='new')-Number(a.tag==='new')||Number(b.tag==='better')-Number(a.tag==='better')||
    Number(b.gain)-Number(a.gain)||Number(b.loss)-Number(a.loss)||a.i-b.i||a.seat-b.seat
  let current=null,list=[]
  const pairs=new Map()
  for(const t of rows)if(t.offer){
    const a=pairs.get(t.pairs)??{n:0,gain:0,loss:0}
    a.n++;a.gain+=t.gain;a.loss+=t.loss
    pairs.set(t.pairs,a)
  }
  $('stamp').textContent='训练批次 0–'+(data.plan.until-1)+'　/　'+total.maps+' 张地图'
  $('intro').textContent='保存胜局的席位从 '+total.initial+' 个增至 '+total.solved+' 个，'+total.all+
    ' 张地图的每个席位都已找到胜法。共 '+total.offers+' 席实际试过换兵。'
  $('metrics').innerHTML=metrics.map(([k,label,n])=>'<button data-k="'+k+'"><span>'+label+'</span><strong>'+n+'</strong></button>').join('')
  $('filter').innerHTML=metrics.map(([k,label])=>'<option value="'+k+'">'+label+'</option>').join('')+
    '<option value="offered">实际换兵</option><option value="none">无替换提议</option><option value="kept">保留旧胜</option>'
  function card(a,b,g,t,alt){
    const role=roles[a.role]??a.role
    const fmt=v=>Number(v.toFixed(2))
    const cells=[['生命',a.hp],['移动',a.mp],['射程',a.reach],['基础总伤',a.power],['治疗',a.heal],['预计到位',a.eta+' 轮']]
    return '<article class="unit '+(alt?'try':'')+'"><div class="side">'+(alt?'换兵试局':'原招募')+
      '<b class="'+(g.win?'win':'')+'">'+result(g,t)+'</b></div><h3>'+a.name+'</h3><p class="form">'+role+' · '+
      (a.screen?'能为邻军提供掩护':'无前排掩护资格')+(a.magic?' · 有魔法攻击':'')+'</p>'+
      '<div class="cash"><b>'+a.cost+' 金</b>　余 '+a.left+' 金　'+(a.stranded?'低于下笔门槛':'达到下笔门槛')+'</div>'+
      '<dl>'+cells.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'+
      '<div class="trade">阵容分 '+fmt(a.score)+'　风行香材料'+(a.refill?'足够':'不足')+'</div>'+
      '<div class="finish"><strong>'+g.rounds+'</strong> 回合　<strong>'+g.losses+'</strong> 个己方单位损失</div></article>'
  }

  function timeline(t){
    const seen=new Map()
    return '<div class="scroll"><table><thead><tr><th>方案</th><th>结局</th><th>回合</th><th>损失</th><th>指令数</th><th>轨迹</th></tr></thead><tbody>'+
      t.history.map((g,i)=>{
        const first=seen.get(g.hash)
        if(!first)seen.set(g.hash,i+1)
        const edit=g.edit?' · 第 '+g.edit.round+' 回合'+(kinds[g.edit.kind]??'局部改动'):''
        const label=(g.source==='vanguard'&&!t.offer?'未换兵':modes[g.source])+(g.step==null?'':' '+g.step)
        return '<tr class="'+(i===t.history.length-1?'attempt':'')+'"><th>'+(i+1)+'　'+label+edit+
          (i===t.before?'<small>原招募对照</small>':'')+
          (t.best?.hash===g.hash&&!first?'<small>当前最佳</small>':'')+'</th><td class="'+(g.win?'win':'')+'">'+
          result(g,t)+'</td><td>'+g.rounds+'</td><td>'+g.losses+'</td><td>'+g.actions+'</td><td>'+
          (first?'同第 '+first+' 条':g.hash.slice(0,8))+'</td></tr>'
      }).join('')+'</tbody></table></div>'
  }
  function story(){
    const t=current
    $('prev').disabled=list.indexOf(t)<=0
    $('next').disabled=!t||list.indexOf(t)===list.length-1
    $('title').textContent=t?title(t):'没有符合条件的席位'
    if(!t){$('story').innerHTML='<p>可更换筛选条件或清空搜索。</p>';return}
    const old=t.history[t.before],trial=t.history.at(-1)
    let main='<div class="meta">'+badge(t)+'<span>'+t.players+' 方 · 批次 '+t.index+' · '+t.unique+
      ' 条不同轨迹</span></div>'
    const p=t.offer
    if(p){
      const {x,before:a,after:b}=p,g=pairs.get(t.pairs)
      const line=t.tag==='new'?'此前没有胜局，这次换兵首次胜出。':
        t.tag==='better'?'上个最佳胜局为 '+t.previous.rounds+' 回合、损失 '+t.previous.losses+
          ' 个单位。这次'+(trial.rounds<t.previous.rounds?'少用 '+(t.previous.rounds-trial.rounds)+' 回合。':'同回合少损失 '+(t.previous.losses-trial.losses)+' 个单位。'):
        t.tag==='open'?'换兵后仍未找到胜法。':t.loss?'换兵让原本的胜局落败，继续保留旧胜局。':'换兵没有超过已保存的胜局。'
      main+='<p class="lead">'+line+'</p><h2>第 '+p.round+' 回合的招募 <span>全局第 '+(p.offset+1)+' 条指令</span></h2>'+
        '<p>同一招募位置，手头 '+x[6]+' 金，最便宜的单位需 '+x[7]+' 金。换兵后余款变化 '+delta(b.left-a.left)+' 金。</p>'+
        '<div class="twins">'+card(a,b,old,t,false)+card(b,a,trial,t,true)+'</div>'
      const roles=[['前排掩护',x[10],a.screen,b.screen],['射程 ≥ 3',x[11],a.ranged,b.ranged],['治疗',x[12],+(a.heal>0),+(b.heal>0)]]
      main+='<section><h2>职责如何变化 <span>不含领主 · 同一单位可兼任</span></h2><p>招募前 '+x[9]+
        ' 名队员，其中 '+x[13]+' 名生命低于 75%。可见敌军 '+x[16]+' 名，'+(x[16]?'其中 '+x[23]+' 名可掩护，'+x[24]+' 名有魔法攻击。':'没有可见的敌方兵种信息。')+'</p>'+
        '<div class="roles">'+roles.map(([role,c,l,r])=>'<div><b>'+role+'</b><span>原招募 '+(c+l)+' 人</span><strong>换兵 '+(c+r)+' 人</strong></div>').join('')+'</div>'+
        '<p class="fine">只有战列和重甲能挡物理远攻，还要与被保护者相邻，并比被保护者更靠近攻击者一格。魔法不受此掩护。这里按招募后的能力计数，未统计实际触发次数。</p></section>'+
        '<aside><b>相同换法</b>　'+t.pairs+' 共 '+g.n+' 席，'+g.gain+' 席转胜、'+g.loss+' 席转败、'+(g.n-g.gain-g.loss)+' 席胜负未变。'+
        ' <button id="pair">查看这些席位</button></aside>'
    }else main+='<p class="empty">这席没有产生可替换的招募提议。新方案沿用了原对照轨迹，仍可核对以下历史尝试。</p>'
    main+='<section><h2>同一局的历次尝试 <span>'+t.history.length+' 条记录 · '+t.unique+' 条不同轨迹</span></h2>'+
      timeline(t)+'<p class="fine">回合与指令数按整场计算。胜局优先，先比回合更短，再比同回合损失更少。相同轨迹只计一次。图号沿用训练编号，席位从 1 开始。</p></section>'+
      '<details><summary>评分和存档说明</summary><p>基础总伤取一次普攻各段全中的最大合计，未扣防御。预计到位按接敌距离、射程和移动力粗估。阵容分是候选排序分，不能当作胜率。余额按最廉招募价判断，未检查下一次是否还有招募格。风行香只检查材料，未保证建筑与行动额度足够。</p><p>同一初始局面沿用已记录的决策，换兵后重新行动。尝试顺序不代表每条轨迹都接着上一条改。这里只比较训练存档，不作独立胜率估计，也不表示线上模型采纳了换兵。</p><code>地图 '+t.key+'<br>对照 '+old.hash+'<br>试局 '+trial.hash+'<br>归档 '+data.plan.data+'</code></details>'
    $('story').innerHTML=main
    if($('pair'))$('pair').onclick=()=>{reset();$('query').value=t.pairs;render()}
  }
  function reset(){
    $('filter').value='all';$('query').value='';$('kind').value='all';$('players').value='all'
  }
  function render(){
    const filter=$('filter').value,kind=$('kind').value,q=$('query').value.trim(),players=$('players').value
    list=rows.filter(t=>{
      if(filter!=='all'&&!(filter==='none'?!t.offer:filter==='offered'?t.offer:filter===t.tag||t[filter]===true))return false
      if(players!=='all'&&t.players!==Number(players))return false
      if(kind!=='all'){
        if(!t.offer)return false
        const {before:a,after:b}=t.offer
        if(!({shield:b.screen>a.screen,expose:b.screen<a.screen,short:b.reach<a.reach,
          magic:b.magic>a.magic,spend:b.stranded>a.stranded,save:b.cost<a.cost})[kind])return false
      }
      return !q||(/^\d+(\/\d+)?$/.test(q)?String(t.i)===q||id(t)===q:t.pairs.includes(q))
    }).sort(cmp)
    if(!list.includes(current))current=list[0]
    $('count').textContent='找到 '+list.length+' 席'
    for(const b of $('metrics').children)b.setAttribute('aria-pressed',String(b.dataset.k===filter))
    $('list').innerHTML=list.map((t,i)=>'<button data-i="'+i+'" aria-current="'+(t===current)+'"><span>'+
      title(t)+badge(t)+'</span><small>'+(t.pairs||'无替换提议')+'</small></button>').join('')
    story()
    const active=$('list').querySelector('[aria-current=true]')
    if(active)$('list').scrollTop=active.offsetTop-6
  }
  function select(i){
    if(!list[i])return
    current=list[i];render()
  }
  $('metrics').onclick=e=>{const b=e.target.closest('button');if(b){reset();$('filter').value=b.dataset.k;current=null;render()}}
  $('list').onclick=e=>{const b=e.target.closest('button');if(b)select(+b.dataset.i)}
  for(const k of ['filter','kind','players','query'])$(k).oninput=()=>{current=null;render()}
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
<title>迷雾谷 · 第一次招募复盘</title><style>${css}</style></head><body>
<header><small><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 4L15 2L26 4V15Q25 23 15 28Q5 23 4 15Z M10 18L15 9L20 18M15 10V23"/></svg>迷雾谷　训练复盘　<span id="stamp"></span></small>
<h1>第一笔招募，换兵后结果如何？</h1><p id="intro"></p><div id="metrics"></div></header>
<main><nav aria-label="查找训练局"><input id="query" type="search" placeholder="图号 / 席位或兵种名，如 5/3" aria-label="查找图号或兵种">
<div class="grid"><select id="filter" aria-label="结果"></select><select id="players" aria-label="参战方"><option value="all">全部</option><option value="2">双方</option><option value="3">三方</option><option value="4">四方</option></select></div>
<select id="kind" aria-label="换兵特点"><option value="all">全部阵容变化</option><option value="shield">新增掩护资格</option><option value="expose">失去掩护资格</option><option value="short">缩短射程</option><option value="magic">增加魔法攻击</option><option value="spend">余额跌破下笔门槛</option><option value="save">降低花费</option></select>
<div class="split"><span id="count"></span><button id="reset">清空筛选</button></div><div id="list"></div></nav>
<div class="paper"><div class="split"><h2 id="title"></h2><div class="controls"><button id="prev">上一席</button><button id="next">下一席</button></div></div><div id="story"></div></div></main>
<script>(${view.toString()})(${json})</script></body></html>`
}

export function report({until=3,verify=false}={}){
  const data=collect(until),{plan,total}=data,key=digest(plan)
  const folder=join(root,'training/mistvale/evolution/vanguard-report',key)
  const file=join(folder,'Mistvale-Vanguard-Review.html')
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
    const t=rows.find(t=>t.tag==='new')??rows.find(t=>t.offer)
    await page.fill('#query',t.i+'/'+t.seat)
    assert.equal(await size(),1)
    assert.equal(await page.locator('#story tbody tr').count(),t.history.length)
    assert.deepEqual(await page.locator('.unit h3').allTextContents(),[t.offer.before.name,t.offer.after.name])
    assert.deepEqual(await page.locator('.cash b').allTextContents(),[t.offer.before.cost+' 金',t.offer.after.cost+' 金'])
    await page.click('#pair')
    assert.equal(await size(),count(rows,r=>r.pairs===t.pairs))
    for(const [k,n] of Object.entries({gain:total.gain,loss:total.loss,new:total.added,better:total.improved,open:total.remaining})){
      await page.click('#metrics [data-k="'+k+'"]')
      assert.equal(await size(),n)
    }
    await page.click('#reset')
    await page.selectOption('#filter','none')
    assert.equal(await size(),total.seats-total.offers)
    if(total.seats>total.offers)assert.equal(await page.locator('.empty').count(),1)
    await page.click('#reset')
    await page.selectOption('#kind','shield')
    assert.equal(await size(),count(rows,t=>t.offer&&t.offer.after.screen>t.offer.before.screen))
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
  const {values:v}=parseArgs({options:{until:{type:'string',default:'3'},browser:{type:'boolean'},verify:{type:'boolean'}}})
  const {file,summary,data}=report({verify:v.verify,until:Number(v.until)})
  const browser=v.browser?await checkBrowser(file,data):null
  console.log(JSON.stringify({file,browser,total:summary.total}))
}
