// Read one sealed development panel. Recover prices by stepping through the
// saved orders up to each decision. No player is asked to choose a move.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {dir as trainingDir,frozen} from './mistvale-evolution-decision-fit.mjs'
import {inspect} from './mistvale-evolution-decision-eval.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home as routing} from './mistvale-evolution-routing-games.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {atPoints} from './mistvale-evolution-observe-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

function directory(index){
  assert.ok(Number.isSafeInteger(index)&&index>=7&&index<16384,'Invalid development index')
  return join(trainingDir,'evaluation','dev-'+index)
}
export const file=join(directory(7),'逐局决策.html')
const names=['base','shared','decision']
const labels={line:'补齐阵型',hire:'改雇英雄',hold:'抢占要道',support:'协同站位',
  growth:'投资建设',reserve:'预留补给',escort:'编队护送',keep:'未改动'}
const role={front:'前排',bow:'远射',magic:'法术'}
const fixed=n=>String(Number(n.toFixed(2)))
const place=p=>'（'+[p.x,p.y,...(p.z?[p.z]:[])].join('，')+'）'

function order(M,v,a){
  const material=k=>M.ecoResourceNames[k].zh
  function priced(text,cost){
    const out=[],income=[]
    for(const [k,n] of Object.entries(cost))if(n)
      (n>0?out:income).push(Math.abs(n)+(k==='gold'?' 金币':' '+material(k)))
    const pieces=[]
    if(out.length)pieces.push('花费 '+out.join('、'))
    if(income.length)pieces.push('获得 '+income.join('、'))
    return {text,cost:pieces.join('，')||'无资源消耗',gold:v.gold[0]-(cost.gold??0)}
  }
  if(a.kind==='move'){
    const unit=v.units.find(u=>u.id===a.id)
    const dest=M.moves(v,a.id,false).find(p=>p.x===a.x&&p.y===a.y&&(p.z??0)===(a.z??unit.z??0))
    assert.ok(dest,'Missing movement quote')
    return {text:M.stats(unit).name.zh+' 从'+place(unit)+'到'+place(a),
      cost:'消耗 '+dest.cost+' 移动力 · 出发前 '+unit.mp}
  }
  if(a.kind==='recruit'){
    const rank=M.stats(M.twilightUnit(v,{type:a.type,side:0,x:a.x,y:a.y,z:a.z??0}))
    return priced('招募'+rank.name.zh+place(a),{gold:rank.cost})
  }
  if(a.kind==='hireHero'){
    const offer=M.heroOffers(v).find(t=>t.id===a.hero)
    assert.ok(offer&&!offer.reason,'Unavailable hero')
    return priced('雇佣'+offer.name.zh+place(offer.cell),offer.cost)
  }
  assert.equal(a.kind,'economy')
  const q=M.economy.quote(v,a)
  assert.ok(q,'Missing town quote')
  const op={sell:'出售',buy:'买入',build:'建造',upgrade:'升级为',craft:'制作'}[a.op]
  const subject=q.site?M.economy.rankOf(q.site).name.zh:
    a.op==='craft'?M.items[a.type].name.zh:(a.amount??1)+' '+material(a.type)
  return priced(op+subject,{...q.cost,gold:(q.cost.gold??0)-(q.gold??0)})
}

function evidence(e){
  const f=e.features
  const arm=e.arm==='escort'?(e.action.kind==='move'?'support':'line'):e.arm
  if(arm==='hire'){
    return ['原队伍有 '+f.screens+' 名盾卫或重甲、'+f.shooters+' 名远射手。',
      '候选英雄'+(f.guard?'可承担前排掩护，':'')+'射程 '+f.reach+'，治疗能力 '+f.heal+'。',
      '金币差额 '+(f.saving>0?'节省 '+f.saving:f.saving<0?'多花 '+(-f.saving):'为零')+'，材料另计。']
  }
  if(arm==='line'){
    const b=f.before
    return ['招募格六格内有前排 '+b.front+'、远射 '+b.bow+'、法术 '+b.magic+'。',
      '从'+role[f.from]+'改为'+role[f.to]+'，前排、远射、法术各一名的组合数为 '+f.triosBefore+' → '+f.triosAfter+' 组。',
      '潜在敌方远射手 '+f.incoming+'，现有掩护单位 '+f.screen+'。']
  }
  if(arm==='growth'||arm==='reserve'){
    const lines=['领主缺少 '+f.missing+' 点生命，'+(f.danger?'可见敌军可能在下一次行动中接近。':'当前不在可见敌军的移动与射程范围内。')]
    if(f.shortfall)lines.push('原行动会造成 '+f.shortfall+' 份材料缺口。')
    if(f.reason==='surplus')lines.push('换售富余材料，保留升级或补给所需库存。')
    if(f.reason==='supply')lines.push('背包缺少此补给，本次只制作一份。')
    if(f.payback)lines.push('按当前卖价折算投入 '+f.pricePaid+' 金币，预计每回合增收折合 '+
      fixed(f.gain)+' 金币，约 '+f.payback+' 回合回本。距回合上限还有 '+f.left+' 回合。')
    return lines
  }
  const change=k=>fixed(f.before[k])+' → '+fixed(f.after[k])
  return ['三格内友军 '+change('company')+'，可共同攻击的目标 '+change('focus')+'。',
    '协同评分 '+change('cooperation')+'，要道评分 '+change('block')+'。',
    '预计可造成伤害 '+change('attack')+'，可能承受的直接伤害 '+change('exposure')+'。']
}

function ending(task,data,expected){
  const {winner,...stats}=terminal(data,task.seat)
  assert.deepEqual(stats,expected)
  const {hp,survivors,commands}=data.result
  return {...stats,winner,hp:hp[task.seat],units:survivors[task.seat],orders:commands[task.seat]}
}

export function load(index=7){
  const dir=directory(index)
  const {model,summary:training}=frozen()
  const summary=read(join(dir,'summary.json')),plan=read(join(dir,'plan.json'))
  const decisions=read(join(dir,'decisions.json'))
  assert.equal(summary.key,digest(plan))
  assert.deepEqual(plan.indices,[index])
  assert.equal(plan.model,training.model)
  assert.equal(plan.frozen,digest(training))
  assert.equal(summary.model,plan.model)
  assert.equal(summary.frozen,plan.frozen)
  assert.equal(summary.hash,digest(decisions))
  assert.equal(summary.primary,'decisionVsBase')
  assert.equal(decisions.length,108)
  assert.deepEqual(summary.stats,report(decisions,names))
  const panel=boards(index,{worker:true})
  assert.equal(plan.panels[0],panel.hash)
  assert.deepEqual(plan.tasks,panel.tasks)
  const control=join(routing,'dev','batch-'+index),book=read(join(control,'outcomes.json'))
  assert.deepEqual(summary.sources,[{index,key:book.key,hash:digest(book.rows)}])
  const M=runtime(),restore=installKnownForts(M)
  try{
    const rows=decisions.map((r,j)=>{
      const task=plan.tasks[j],{i,players,seat}=task
      assert.deepEqual([i,players,seat],[r.i,r.players,r.seat])
      const game=(folder,key,link)=>{
        const t=packed(join(folder,'games',i+'-'+seat+'.json.gz'))
        assert.equal(link,t.link)
        assert.equal(link,digest([key,task,t.data]))
        return t.data
      }
      assert.equal(book.rows[j].link,r.control)
      const {base,shared}=game(control,book.key,r.control)
      const data=game(dir,summary.key,r.link)
      assert.equal(data.terrain,r.terrain)
      const {decision,...checked}=inspect(task,data,base,model.gate)
      const {arm,first,value,changes}=r
      assert.deepEqual(checked,{arm,first,value,changes})
      assert.deepEqual(decision,r.results.decision)
      const proof=panel.load(task),{config}=proof.row
      const results=[base,shared??base,data].map((t,k)=>ending(task,t,r.results[names[k]]))
      const edits=atPoints(M,{proof,base:data},data.events,(v,e)=>({
        round:e.round,offset:e.offset,gold:v.gold[0],original:order(M,v,e.original),
        action:order(M,v,e.action),facts:evidence(e)
      }))
      return {i,seat,players,clan:M.clans[config.races[seat]].name.zh,
        mode:config.mode==='city'?'城建':'战争',fog:{all:'全迷雾',partial:'局部迷雾',off:'无迷雾'}[config.fog],
        results,edits,arm:arm??'keep',value}
    })
    const rolling={seats:training.seats,base:training.live.base.wins,active:training.live.active.wins}
    return {indices:[index],stats:summary.stats,rows,labels,variant:training.selected,model:training.model,rolling,
      hash:summary.hash,trainingMaps:training.terrains.length,threshold:model.gate.threshold}
  }finally{restore()}
}

// Kept self-contained for file:// use. No imports or external requests.
function mount(data){
  const {rows,stats,labels,threshold}=data
  const $=id=>document.getElementById(id)
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;')
  const option=(key,text)=>'<option value="'+esc(key)+'">'+esc(text)+'</option>'
  const num=n=>n.toFixed(1),pct=n=>num(n*100)+'%'
  const sign=n=>(n>0?'+':'')+num(n)
  const tone=n=>n>0?'gain':n<0?'loss':''
  const winner=t=>t.win?'胜':t.timeout?'超时':t.winner==null?'平':'负'
  const diff=r=>Number(r.results[2].win)-Number(r.results[0].win)
  const outcome=r=>diff(r)>0?'新增胜局':diff(r)<0?'丢失胜局':r.edits.length?'胜负不变':'未改动'
  const short=r=>'图 '+r.i+' · 第 '+(r.seat+1)+' 席'
  const names=['原策略','共享策略','决策模型']
  const top=stats.all,pair=top.pairs.decisionVsBase
  $('batch').textContent='雾河战记　 /　开发批次 '+(data.indices??[7]).map(n=>String(n).padStart(2,'0')).join('、')
  $('subtitle').textContent=top.maps+' 张开发图 · '+top.games+' 个席位 · 每图轮换全部阵营'
  $('headline').textContent=top.arms.decision.wins+' / '+top.games
  $('headlineSub').textContent='决策模型获胜 · 胜率 '+pct(top.arms.decision.winRate)
  $('meta').textContent='模型由 '+data.trainingMaps+' 张训练图拟合，开赛前冻结。对手为 V13.12。'
  const variants={steady:'稳健',wide:'宽松',guarded:'保守',direct:'直接',responsive:'敏捷'}
  $('training').textContent='训练阶段的滚动核验共 '+data.rolling.seats+' 席，原策略获胜 '+data.rolling.base+
    ' 席，逐批选出的模型获胜 '+data.rolling.active+' 席。这些对局单独统计。最终选用'+
    (variants[data.variant]??data.variant)+'方案，触发门槛 '+threshold.toFixed(4)+'。'
  $('mark').textContent='模型 '+data.model.slice(0,12)+' · 数据 '+data.hash.slice(0,12)
  $('net').textContent='比原策略新增 '+pair.gained+' 胜、丢失 '+pair.lost+' 胜，净变化 '+
    sign(pair.deltaPP)+' 个百分点。'
  $('changed').textContent='改动 '+pair.changed+' / '+top.games+' 席'
  const percentCell=(t,n)=>'<td><b>'+pct(t.winRate)+'</b><small>'+t.wins+' / '+n+'</small></td>'
  const groups=[[0,top],[2,stats.byPlayers[2]],[3,stats.byPlayers[3]],[4,stats.byPlayers[4]]]
  $('rates').innerHTML=groups.map(([n,s])=>{
    const p=s.pairs.decisionVsBase,[lo,hi]=p.ci95PP
    const bar='<span class="bar"><i style="left:'+((100+lo)/2)+'%;width:'+((hi-lo)/2)+'%"></i>'+
      '<em style="left:'+((100+p.deltaPP)/2)+'%"></em></span>'
    return '<tr><th scope="row">'+(n?n+' 人':'合计')+'<small>'+s.maps+' 图</small></th>'+
      percentCell(s.arms.base,s.games)+percentCell(s.arms.shared,s.games)+percentCell(s.arms.decision,s.games)+
      '<td><b class="gain">+'+p.gained+'</b> / <b class="loss">−'+p.lost+'</b></td>'+
      '<td class="'+tone(p.net)+'"><b>'+sign(p.deltaPP)+'</b></td><td>'+bar+
      '<small>'+sign(lo)+' 至 '+sign(hi)+'</small></td></tr>'
  }).join('')
  const [low,high]=pair.ci95PP
  $('interpret').textContent=(low<=0&&high>=0?'总区间包含零，样本仍不足以确认稳定的胜率变化。':
    '总区间位于零的'+(low>0?'上':'下')+'方，结果只适用于本批开发对局。')+
    '原策略与决策模型各有 '+top.arms.base.timeouts+'、'+top.arms.decision.timeouts+' 局超时，均按未胜计算。'
  $('arm').innerHTML=option('','全部策略')+Object.entries(labels).map(([arm,name])=>
    option(arm,name+' · '+rows.filter(r=>r.arm===arm).length)).join('')
  let candidates=[],selected=null
  const clause={
    all:()=>true,gain:r=>diff(r)>0,loss:r=>diff(r)<0,same:r=>!diff(r)&&!!r.edits.length,
    touched:r=>!!r.edits.length,keep:r=>!r.edits.length
  }
  function edit(j){
    const r=selected
    $('steps').innerHTML=r.edits.map((e,k)=>'<button data-step="'+k+'" aria-pressed="'+(j===k)+
      '">第 '+e.round+' 回合</button>').join('')
    if(!r.edits.length){
      $('edit').innerHTML='<p class="muted">本席没有替代指令。决策模型从开局打到终局，完整命令与原策略相同。</p>'
      return
    }
    const e=r.edits[j]
    const order=(d,name)=>'<div><small>'+name+'</small><strong>'+esc(d.text)+'</strong><p>'+
      esc(d.cost)+(d.gold==null?'':' · 余 '+d.gold+' 金币')+'</p></div>'
    $('edit').innerHTML='<p class="muted">全场第 '+(e.offset+1)+' 条指令 · '+
      (e.action.gold==null?'移动前':'行动前有 '+e.gold+' 金币')+' · '+
      (j?'在已改变的局面中重新选择':'此前所有席位的命令与原策略一致')+'</p>'+
      '<div class="orders">'+order(e.original,j?'当前局面原拟指令':'原策略指令')+
      order(e.action,'实际替代指令')+'</div><h3>局面与配合依据</h3><ul>'+
      e.facts.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>'+
      '<small>首次选择评分 '+r.value.toFixed(4)+'，触发门槛 '+threshold.toFixed(4)+
      '。评分用于比较候选，局面指标属于行动前的估算。</small>'
  }
  function select(j){
    selected=candidates[j]
    $('match').value=String(j)
    $('prev').disabled=j<=0
    $('next').disabled=j>=candidates.length-1
    $('decision').hidden=!selected
    $('empty').hidden=!!selected
    if(!selected)return
    const r=selected
    $('matchTitle').textContent=short(r)+' · '+r.clan
    $('matchMeta').textContent=r.players+' 人 · '+r.mode+' · '+r.fog+' · '+labels[r.arm]+' · '+r.edits.length+' 次改动'
    $('outcome').textContent=outcome(r)
    $('outcome').className='tag '+tone(diff(r))
    $('finals').innerHTML=r.results.map((t,k)=>'<tr><th scope="row">'+names[k]+
      '</th><td class="'+(t.win?'gain':'')+'"><b>'+winner(t)+'</b></td><td>'+
      (t.winner==null?'无':'第 '+(t.winner+1)+' 席')+'</td><td>'+t.rounds+'</td><td>'+t.losses+
      '</td><td>'+t.units+'</td><td>'+t.hp+'</td><td>'+t.orders+'</td></tr>').join('')
    edit(0)
  }
  function filter(){
    const n=Number($('players').value),arm=$('arm').value
    candidates=rows.filter(r=>(!n||r.players===n)&&(!arm||r.arm===arm)&&clause[$('status').value](r))
    const count=fn=>candidates.filter(fn).length
    $('counts').textContent='选中 '+candidates.length+' 席 · 新增 '+count(clause.gain)+' 胜 · 丢失 '+count(clause.loss)+' 胜'
    $('match').innerHTML=candidates.map((r,i)=>option(i,short(r)+' · '+r.players+' 人 · '+
      labels[r.arm]+' · '+winner(r.results[0])+' → '+winner(r.results[2]))).join('')||option('','没有符合条件的对局')
    $('match').disabled=!candidates.length
    const visible=candidates.indexOf(selected),first=candidates.findIndex(clause.touched)
    select(visible>=0?visible:Math.max(0,first))
  }
  for(const id of ['players','arm','status'])$(id).onchange=filter
  $('reset').onclick=()=>{
    $('players').value='0'
    $('arm').value=''
    $('status').value='all'
    filter()
  }
  $('steps').onclick=event=>{
    const button=event.target.closest('button[data-step]')
    if(button)edit(Number(button.dataset.step))
  }
  $('match').onchange=()=>select(Number($('match').value))
  $('prev').onclick=()=>select(Number($('match').value)-1)
  $('next').onclick=()=>select(Number($('match').value)+1)
  filter()
}

export function render(data){
  const encoded=JSON.stringify(data).replaceAll('<','\\u003c')
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<title>雾河战记 · 逐局决策</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f5ef;color:#183637;font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{width:min(1032px,94%);margin:26px auto 46px}header,.box{border-radius:18px;padding:clamp(16px,3vw,30px);margin-bottom:18px}
header{color:#fff;background:radial-gradient(ellipse at 98% 100%,#1e6667,transparent 62%),#123837;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}
header div:last-child{text-align:right}header b{color:#e1f5a9;letter-spacing:.12em;font-size:13px}header p{color:#d0e5dd;margin:0}
h1,h2,h3,p{margin:0}h1{font-size:clamp(26px,4vw,40px);letter-spacing:.03em;margin:5px 0}h2{font-size:21px}h3{font-size:16px;margin:18px 0 6px}
#headline{font-size:clamp(34px,5vw,48px);font-weight:700;line-height:1.25}.box{background:#fff;border:1px solid #dce4db}
.row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}.row+p{margin:5px 0 12px}
.muted,small,footer{color:#506969;font-size:13px}small{display:block;font-weight:400}.tag{background:#eef3eb;border-radius:6px;padding:4px 10px;font-size:13px;font-weight:650}
.gain{color:#006749}.loss{color:#b23c23}.tag.loss{background:#fff0ea}.tag.gain{background:#e6f7ef}
.scroll{overflow-x:auto;border:1px solid #dbe4dc;border-radius:10px;margin:12px 0;-webkit-overflow-scrolling:touch}
table{width:100%;white-space:nowrap;border-collapse:collapse;font-size:14px;text-align:right}th,td{padding:10px 13px}
th:first-child{position:sticky;left:0;background:white;text-align:left;z-index:1}
thead th,thead th:first-child{font-size:13px;background:#edf3ef;color:#426261;font-weight:600}
tbody tr{border-top:1px solid #e6ebe7}#rates td:nth-child(4),#finals tr:last-child>*{background:#f0f8f3}
.bar{display:block;width:124px;position:relative;height:12px;margin:3px 0 4px auto;background:linear-gradient(#d8e3dc,#d8e3dc) center/100% 1px no-repeat}
.bar:before{content:"";position:absolute;left:50%;height:100%;width:1px;background:#849693}.bar i,.bar em{position:absolute;top:3px;height:6px;background:#7ab2a2;border-radius:4px}
.bar em{width:9px;height:9px;top:1px;border-radius:50%;background:#134445;transform:translateX(-50%)}
details{margin-top:13px}summary{cursor:pointer;color:#176453;font-weight:600}details p{margin:7px 0}
button,select{font:inherit;color:inherit;min-height:42px;border:1px solid #cbd9d3;border-radius:9px;background:#fff;padding:6px 12px;cursor:pointer;max-width:100%}
button:hover:not(:disabled),select:hover:not(:disabled){border-color:#147864}button[aria-pressed=true]{background:#185b50;color:#fff;border-color:#185b50}
button:disabled,select:disabled{opacity:.48;cursor:default}button:focus-visible,select:focus-visible{outline:3px solid #dc8c22;outline-offset:2px}
.filters{display:grid;grid-template-columns:1fr 1.4fr 1fr auto;gap:12px;align-items:end;margin:14px 0}label{font-size:13px;font-weight:600;color:#466260}
label select{display:block;margin-top:4px;width:100%;font-size:15px;color:#173b36;font-weight:400}
.picker{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;padding:11px 0 16px;border-bottom:1px solid #dfe7df}
#decision{margin-top:20px}#empty{margin-top:20px}#matchTitle{font-size:19px}#steps{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 8px}
.orders{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.orders>div{background:#f3f5f2;padding:14px 17px;border-radius:10px;border-left:4px solid #a2b3aa}
.orders>div+div{background:#e7f4ec;border-color:#19725a}.orders strong{display:block;font-weight:700;font-size:17px;margin:2px 0 5px;overflow-wrap:anywhere}
.orders p{font-size:14px}ul{margin:6px 0 10px;padding-left:1.4em}li::marker{color:#38816e}footer{text-align:center;padding:0 5px}#mark{overflow-wrap:anywhere}
@media(max-width:680px){main{margin-top:10px}.filters{grid-template-columns:1fr 1.2fr;gap:8px}.orders{grid-template-columns:1fr}
header div:last-child{text-align:left}th,td{padding:9px}button,select{font-size:14px;padding:6px 8px}.picker{gap:6px}h2{font-size:19px}.box{padding:14px}#match{grid-column:1/-1;grid-row:1}.picker{grid-template-columns:1fr 1fr}}
@media print{main{width:100%;margin:0}.filters,.picker,#reset,#counts{display:none}header{background:white;color:#163734}header b,header p{color:#163734}.box{break-inside:avoid}.scroll{overflow:visible}th,td{padding:5px}table{font-size:12px}}
</style></head>
<body><main>
<header><div><b id="batch"></b><h1>逐局决策</h1><p id="subtitle"></p></div>
<div><div id="headline"></div><p id="headlineSub"></p></div></header>
<section class="box"><div class="row"><h2>同图同席胜率</h2><span class="tag" id="changed"></span></div>
<p id="net"></p><div class="scroll" tabindex="0" aria-label="各人数胜率，窄屏可横向滚动">
<table><thead><tr><th>人数</th><th>原策略</th><th>共享策略</th><th>决策模型</th><th>新增 / 丢失</th><th>变化</th><th>95% 区间</th></tr></thead><tbody id="rates"></tbody></table></div>
<p id="interpret" class="muted"></p>
<details class="muted"><summary>如何读这份对照</summary>
<p id="meta"></p><p id="training"></p><p>每种策略都用同一地图、席位和初始战斗随机状态。原策略按原计划执行，共享策略作为另一组参照。新增与丢失分别统计决策模型把原先未胜变为获胜、把原先获胜变为未胜的席位。</p>
<p>胜率差和 95% 区间的单位为百分点。按玩家人数分层，对整张地图的全部席位一起重复抽样 10,000 次。竖线是零，圆点是观测差值，横条是区间。此处统计开发集，不代表最终验收。</p>
</details></section>
<section class="box"><div class="row"><h2>查看一局</h2><span id="counts" class="muted" aria-live="polite"></span></div>
<div class="filters"><label>玩家人数<select id="players"><option value="0">全部人数</option><option value="2">2 人</option><option value="3">3 人</option><option value="4">4 人</option></select></label>
<label>决策策略<select id="arm"></select></label>
<label>相对原策略<select id="status"><option value="all">全部结果</option><option value="gain">改进 · 新增胜局</option><option value="loss">退步 · 丢失胜局</option><option value="same">改动后胜负不变</option><option value="touched">全部有改动</option><option value="keep">未改动</option></select></label>
<button id="reset">重置筛选</button></div>
<div class="picker"><button id="prev">上一局</button><select id="match" aria-label="地图与席位"></select><button id="next">下一局</button></div>
<p id="empty" hidden>没有符合条件的对局，请调整筛选条件。</p>
<article id="decision" aria-live="polite"><div class="row"><h2 id="matchTitle"></h2><span id="outcome"></span></div>
<p id="matchMeta" class="muted"></p><div id="steps" role="group" aria-label="改动发生的回合"></div>
<div id="edit"></div>
<h3>同一席位的终局</h3>
<div class="scroll" tabindex="0" aria-label="三种策略的终局，窄屏可横向滚动">
<table><thead><tr><th>策略</th><th>结果</th><th>获胜方</th><th>回合</th><th>损失部队</th><th>存活部队</th><th>剩余生命</th><th>指令数</th></tr></thead><tbody id="finals"></tbody></table></div>
<p class="muted">损失、存活、剩余生命总和和指令数都只统计受测席位。终局是整场对战的结果，无法单独归因于某次改动。</p></article>
</section>
<footer>雾河战记 · 逐席配对开发评测<p id="mark"></p></footer>
</main><noscript>请启用浏览器脚本以查看离线报告。</noscript>
<script>(${mount.toString()})(${encoded})</script></body></html>\n`
}

export async function generate({index=7,follow=false,verify=false}={}){
  const dir=directory(index),file=join(dir,'逐局决策.html')
  const marker=join(dir,'summary.json')
  if(!existsSync(marker)){
    assert.ok(follow,'Development evaluation is incomplete')
    console.log(JSON.stringify({waiting:marker}))
    while(!existsSync(marker))await delay(10000)
  }
  const data=load(index),html=render(data)
  if(verify||existsSync(file))assert.equal(digest(readFileSync(file,'utf8')),digest(html),'Report differs')
  else save(file,html)
  return {file,rows:data.rows.length,hash:digest(html)}
}

if(import.meta.main){
  const {values}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  if(values.index!==undefined)values.index=Number(values.index)
  console.log(JSON.stringify(await generate(values)))
}
