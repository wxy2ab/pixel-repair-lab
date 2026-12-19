// Retrospective training report. Read sealed outcomes only. To price an
// intervention, apply the saved actions up to it, without any AI turns.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {arms,setup,block,home,revision,validate} from './mistvale-evolution-horizon-games.mjs'

const labels={line:'补齐编队',hire:'优先雇佣',hold:'把守要道',support:'前后排协同',
  growth:'优先增产',reserve:'预留补给',escort:'补兵后掩护'}
const goods={gold:'金',wood:'木材',stone:'石材',gem:'宝石',crystal:'水晶',metal:'金属'}
const keys=Object.keys(goods)
const amount=n=>Number(n.toFixed(2))
const point=p=>'('+[p.x,p.y,p.z??0].join(', ')+')'

export function reason(f){
  if(f.before&&f.after&&f.style){
    const {before:b,after:a}=f
    const change=k=>amount(b[k])+' → '+amount(a[k])
    const core=f.style==='hold'?'要道评分 '+change('block')+(a.choke?'，位于隘口':''):
      '附近友军 '+change('company')+'，协作评分 '+change('cooperation')
    return core+'。预计攻击 '+change('attack')+'，暴露火力 '+change('exposure')+'。综合评分提高 '+amount(f.gain)+'。'
  }
  if(f.direction==='hireHero')return '当前有 '+f.screens+' 名掩护者、'+f.shooters+' 名远射手。英雄射程 '+f.reach+
    ' 格，治疗 '+f.heal+'，'+(f.guard?'能承担前排。':'按火力、支援与价格综合选择。')
  if(f.triosBefore!=null){
    const count=v=>[v.front,v.bow,v.magic].join(' / ')
    const cause={vacancy:'补空缺',screen:'补前排掩护',caster:'补攻击法系',balance:'平衡编队'}[f.reason]
    return cause+'。招募点六格内的前排 / 弓手 / 法系从 '+count(f.before)+' 变为 '+count(f.after)+'。'
  }
  if(f.reason==='supply')return '留一份补给。领主缺 '+f.missing+' 点生命，'+(f.danger?'在可见敌人威胁范围内。':'未见近身威胁。')+
    '照原方案执行后，补给材料缺口为 '+f.shortfall+'。'
  if(f.reason==='surplus')return '改卖富余材料，避免原交易产生 '+f.shortfall+' 单位的补给或升级缺口。'
  assert.ok(f.reason==='income'||f.reason==='secure-upgrade')
  return (f.reason==='income'?'优先增产':'先落实升级')+'。每回合金币产出变化 '+f.goldGain+
    '，计入材料后估算增产折合 '+amount(f.gain)+' 金，预计 '+f.payback+' 回合回本。'
}

function title(M,a,race){
  const type=a.type
  if(a.kind==='move')return '单位 '+a.id+' 移至 '+point(a)
  if(a.kind==='recruit'){
    const name=M.baseRank({type,side:0,twilight:race===1&&M.twilightType(type)}).name.zh
    return '招募'+name+' '+point(a)
  }
  if(a.kind==='hireHero')return '雇佣'+M.heroInfo({hero:{id:a.hero,level:1,talents:{}}}).name.zh
  if(a.op==='buy'||a.op==='sell')return (a.op==='sell'?'卖出':'买入')+(a.amount??1)+' '+goods[type]
  if(a.op==='craft')return '制作'+(M.items[type]?.name?.zh??type)
  if(a.op==='build'||a.op==='upgrade')return (a.op==='build'?'建造':'升级')+M.ecoBuildings[type].name.zh+
    (a.branch?' · 路线 '+a.branch:'')
  if(a.op==='capital')return '主城 · '+M.capitalPaths[type].name.zh
  if(a.op==='train')return '训练 · '+M.economy.courses[type].name.zh
  return ({project:'工程',fortify:'设防',heritage:'传承'}[a.op]??a.kind)+' · '+type
}

function resources(M,s){
  const stock=M.ecoStock(s,0)
  return Object.fromEntries(keys.map(k=>[k,k==='gold'?s.gold[0]:stock[k]]))
}
function costText(delta){
  const list=keys.filter(k=>delta[k]).map(k=>(delta[k]>0?'+':'')+delta[k]+' '+goods[k])
  return list.length?list.join(' · '):'资源无变化'
}
function quotation(M,v,a){
  if(a.kind==='move'){
    const z=a.z??v.units.find(t=>t.id===a.id).z??0
    const dst=M.moves(v,a.id,false).find(p=>p.x===a.x&&p.y===a.y&&(p.z??0)===z)
    assert.ok(dst)
    return dst.cost+' 移动力'
  }
  if(a.kind==='recruit'){
    const unit=M.twilightUnit(v,{type:a.type,side:0,x:a.x,y:a.y,z:a.z??0})
    return costText({gold:-M.stats(unit).cost})
  }
  const q=M.economy.quote(v,a)
  assert.ok(q)
  return costText(Object.fromEntries(keys.map(k=>[k,(k==='gold'?(q.gold??0):0)-(q.cost[k]??0)])))
}

// The original order on later turns belongs to this branch. Its quote
// is taken in this state, never from the old control at the same offset.
function annotate(M,config,seat,data,changes){
  const game=open(config),edits=[],race=config.races[seat]
  try{
    assert.equal(game.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(game.view()).tiles),data.terrain)
    for(const [offset,[k,round,a]] of data.trace.entries()){
      assert.equal(game.side,k)
      assert.equal(game.s.round,round)
      const e=changes[edits.length]
      if(offset!==e.offset){game.act(a);continue}
      assert.equal(k,seat)
      const v=game.view(),before=resources(M,v)
      const quote=quotation(M,v,e.original)
      const unit=a.kind==='move'?v.units.find(t=>t.id===a.id):null
      const actor=unit?M.baseRank(unit).name.zh:null
      const cost=unit?quotation(M,v,a):null
      game.act(a)
      assert.equal(game.side,seat)
      const after=resources(M,game.s)
      const delta=Object.fromEntries(keys.map(k=>[k,after[k]-before[k]]))
      const mp=unit?game.s.units.find(t=>t.id===a.id)?.mp:null
      const f=e.features
      if(f.gold!=null)assert.equal(f.gold,before.gold)
      if(f.goldAfter!=null)assert.equal(f.goldAfter,after.gold)
      const spent=unit?cost+(mp!=null?'，余 '+mp:''):costText(delta)+'，余 '+after.gold+' 金'
      edits.push({...e,quote,spent,delta,description:reason(f),
        old:title(M,e.original,race),next:(actor?actor+' · ':'')+title(M,a,race)})
      if(edits.length===changes.length)break
    }
    assert.equal(edits.length,changes.length)
    return edits
  }finally{game.dispose()}
}

export function collect(count){
  assert.ok(Number.isSafeInteger(count)&&count>0&&count<=24)
  const env=setup(true),M=runtime(),rows=[],sources=[]
  assert.deepEqual(env.plan,read(join(home,'plan.json')))
  assert.deepEqual(Object.keys(labels),arms)
  const restore=installKnownForts(M)
  try{
    for(let j=0;j<count;j++){
      const book=block(j,env)
      sources.push(book.hash)
      assert.equal(book.rows.length,9)
      for(const row of book.rows){
        const {i,seat,players,first,original}=row,task={i,players,seat}
        const {proof,base}=env.get(task),{config}=proof.row
        assert.equal(row.id,'train-'+i)
        assert.equal(proof.row.rival,'v1312')
        assert.equal(proof.row.split,'search')
        assert.equal(row.terrain,base.terrain)
        assert.deepEqual(original,terminal(base,seat))
        assert.deepEqual(Object.keys(row.results),arms)
        const race=config.races[seat],results={}
        if(first)assert.deepEqual(base.trace[first.offset],[seat,first.round,first.original])
        for(const arm of arms){
          const r=row.results[arm]
          if(!r.changes.length){
            assert.deepEqual(r,{...original,changes:[]})
            results[arm]=r
            continue
          }
          const {input,link,...expected}=r
          assert.equal(input,digest([env.key,task,base.hash,arm]))
          const file=packed(join(home,'games',input+'.json.gz'))
          assert.equal(link,file.link)
          assert.equal(link,digest([input,file.data]))
          const {kind,arm:label,...offer}=r.changes[0]
          assert.equal(kind,'edit')
          assert.equal(label,arm)
          assert.ok(first&&offer.offset>=first.offset)
          assert.deepEqual(validate(base,seat,arm,{first,offers:{[arm]:offer}},file.data),expected)
          results[arm]={...r,changes:annotate(M,config,seat,file.data,r.changes)}
        }
        rows.push({...task,block:j,race:M.clans[race].name.zh,mode:config.mode==='city'?'经营':'战略',
          fog:{all:'全图迷雾',partial:'局部迷雾',off:'无迷雾'}[config.fog],original,results,
          first:first&&{...first,label:title(M,first.original,race)}})
      }
    }
  }finally{restore()}
  return {rows,sources,labels,key:env.key,revision}
}

// Render a single seat at a time, including the control and untriggered
// programs. The filter never changes the denominator of the top table.
function browser(data){
  'use strict'
  const {rows,labels,sources}=data,arms=Object.keys(labels)
  const $=id=>document.getElementById(id)
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const status=r=>r.win?'胜':r.timeout?'超时':'负'
  const outcome=r=>'<b class="'+(r.win?'pos':r.timeout?'muted':'neg')+'">'+status(r)+'</b>'
  const value=(r,a)=>a==='original'?r.original:r.results[a]
  const count=(rows,p)=>rows.filter(p).length
  const n0=count(rows,r=>r.original.win)
  const n=count(rows,r=>!r.original.win&&arms.some(a=>r.results[a].win))
  const changed=rows.flatMap(r=>Object.values(r.results)).filter(t=>t.changes.length)
  $('head').textContent='前 '+sources.length+' 块 · '+new Set(rows.map(r=>r.i)).size+' 张训练图 · '+rows.length+' 席 · '+changed.length+' 次方案实战'
  $('summary').textContent='原局赢 '+n0+' 席。其余 '+(rows.length-n0)+' 席中，'+n+' 席至少有一个方案扭转结果。此数按赛后结果挑选，不能当作可部署模型的胜场。'
  $('statistics').innerHTML=arms.map(a=>{
    const group=rows.map(r=>r.results[a]),wins=count(group,r=>r.win)
    const plus=count(rows,r=>r.results[a].win&&!r.original.win)
    const minus=count(rows,r=>!r.results[a].win&&r.original.win)
    const edits=group.reduce((sum,r)=>sum+r.changes.length,0)
    return '<tr><th>'+labels[a]+'</th><td>'+count(group,r=>r.changes.length)+'</td><td>'+edits+'</td><td>'+
      wins+' / '+rows.length+'</td><td class="pos">'+plus+'</td><td class="neg">'+minus+'</td><td>'+count(group,r=>r.timeout)+'</td></tr>'
  }).join('')
  $('foot').textContent='核对现有文件　node scripts/mistvale-evolution-horizon-examples.mjs --count '+sources.length+' --verify\n'+
    '训练档案　training/mistvale/evolution/horizon/'+data.revision+'/\n原局　training/mistvale/evolution/routing/search/batch-批号/games/地图号-席位号.json.gz\n'+
    '块索引自 0 起，分支文件放在 games/输入指纹.json.gz。先核对分支与原局的地图、战斗随机流、首次改动前的指令前缀及完整轨迹哈希，再沿保存的指令读出支出。\n'+
    '计划指纹 '+data.key+'\n'+sources.map((s,j)=>'块 '+j+'　'+s).join('\n')
  const checks=arms.map(a=>{
    const el=document.createElement('label'),input=document.createElement('input')
    input.type='checkbox';input.value=a;input.checked=true
    el.append(input,labels[a]);$('arms').append(el)
    return input
  })
  const focus=()=>checks.filter(x=>x.checked).map(x=>x.value)
  const flips=(r,a)=>r.original.win!==r.results[a].win
  let subset=[],active='',view=''
  function refresh(){
    const names=focus(),base=$('base').value,players=$('players').value,criterion=$('criterion').value
    const meets=(r,a)=>criterion==='flip'?flips(r,a):criterion==='changed'?!!r.results[a].changes.length:
      criterion==='multiple'?r.results[a].changes.length>1:criterion==='untouched'?!r.results[a].changes.length:true
    subset=rows.filter(r=>(!base||(base==='win')===r.original.win)&&(!players||String(r.players)===players)&&
      names.length&&($('match').value==='all'?names.every(a=>meets(r,a)):names.some(a=>meets(r,a))))
    $('count').textContent='匹配 '+subset.length+' / '+rows.length+' 席'
    $('board').replaceChildren()
    for(const [i,r] of subset.entries()){
      const gains=count(names,a=>flips(r,a))
      const text='图 '+r.i+' · 席 '+r.seat+'　'+r.players+' 方　原局'+status(r.original)+(gains?'　'+gains+' 案改变胜负':'')
      $('board').add(new Option(text,i))
    }
    if(!subset.length){
      $('analysis').innerHTML='<p class="empty">'+(names.length?'暂无匹配原局，请调整筛选条件。':'请至少选一个方案。')+'</p>'
      $('prev').disabled=$('next').disabled=true
      return
    }
    display(Math.max(0,subset.findIndex(r=>r.i+'-'+r.seat===active)))
  }
  function display(i){
    const r=subset[i]
    if(!r)return
    active=r.i+'-'+r.seat
    $('board').value=String(i)
    $('prev').disabled=i===0
    $('next').disabled=i===subset.length-1
    const names=focus()
    if(!names.includes(view))view=names.find(a=>flips(r,a))||names.find(a=>r.results[a].changes.length)||names[0]
    let html='<h2>图 '+r.i+' · 席 '+r.seat+'　'+esc(r.race)+'</h2><p class="muted">块 '+r.block+'　'+r.players+' 方 · '+r.mode+' · '+r.fog+' · 对手 V13.12</p>'
    if(r.first){
      const {round,offset,label,x}=r.first
      html+='<div class="notice"><strong>共同起点 · 第 '+round+' 回合</strong>　此前已执行 '+offset+' 条指令，原计划'+esc(label)+
        '。<br>我方 '+x.own+' 个单位，重伤 '+x.wounded+' 个，可见敌方 '+x.foes+' 个。库存 '+x['budget/gold']+' 金，静态收入 '+x['budget/income']+' 金。</div>'
    }else html+='<div class="notice">全程没有进入方案选择点。</div>'
    html+='<div class="scroll"><table><thead><tr><th>点方案看时间线</th><th>执行次数</th><th>首次改动</th><th>结果</th><th>终局回合</th><th>我方损失</th><th>全局指令</th></tr></thead><tbody>'
    for(const a of ['original',...names]){
      const v=value(r,a),edits=v.changes||[],t=edits[0]
      const button=a==='original'?'原局':'<button data-arm="'+a+'" aria-pressed="'+(a===view)+'">'+labels[a]+'</button>'
      html+='<tr class="'+(a===view?'active':'')+'"><th>'+button+'</th><td>'+(a==='original'?'—':edits.length+' / 3')+'</td><td>'+
        (t?'第 '+t.round+' 回合 · '+esc(t.next):a==='original'?'—':'沿用原局')+'</td><td>'+outcome(v)+
        '</td><td>'+v.rounds+'</td><td>'+v.losses+'</td><td>'+v.actions+'</td></tr>'
    }
    html+='</tbody></table></div><p class="muted">每个方案独立从同一原局出发。执行次数按替换的指令数计，损失按我方阵亡单位计，指令数包含所有阵营。不同方案可能产生相同轨迹。</p>'
    const chosen=r.results[view],edits=chosen.changes
    const same=['original',...arms].filter(a=>a!==view&&value(r,a).hash===chosen.hash).map(a=>labels[a]||'原局')
    html+='<h2>'+labels[view]+' · 干预时间线</h2>'
    if(edits.length){
      const first=edits[0]
      html+='<p>与原局前 '+first.offset+' 条指令相同。第 '+first.round+' 回合首次改动，之后每次按分支当前局面重新判断。</p>'
      for(const [j,t] of edits.entries()){
        html+='<article><h3>第 '+t.round+' 回合　<span>第 '+(j+1)+' 次 · 偏移 '+t.offset+'</span></h3>'+
          '<div class="columns"><div>原计划　<b>'+esc(t.old)+'</b><br><small>当时报价　'+esc(t.quote)+'</small></div>'+
          '<div>实际执行　<b>'+esc(t.next)+'</b><br><small>实付或净变化　'+esc(t.spent)+'</small></div></div>'+
          '<p>'+esc(t.description)+'</p><details><summary>查看当时指令、资源净变化与特征</summary><pre>'+
          esc(JSON.stringify({original:t.original,action:t.action,delta:t.delta,features:t.features},null,2))+'</pre></details></article>'
      }
      html+='<p class="muted">“原计划”是分支走到此刻时 AI 准备执行的指令。正值为入账，负值为扣减。移动按路线消耗记录。攻击、暴露与回本周期均为决策时的估算。</p>'
    }else html+='<p>没有符合条件的替代指令。采用原局完整终局记录，未额外模拟。</p>'
    html+='<div class="notice"><strong>终局　'+outcome(r.original)+' → '+outcome(chosen)+'</strong>　回合 '+r.original.rounds+' → '+chosen.rounds+
      '　我方损失 '+r.original.losses+' → '+chosen.losses+'　全局指令 '+r.original.actions+' → '+chosen.actions+
      (same.length?'<br>相同指令轨迹　'+same.join('、'):'')+'</div>'
    html+='<details><summary>本席来源与哈希</summary><pre>'+esc(JSON.stringify({batch:Math.floor(r.i/36),i:r.i,seat:r.seat,
      block:r.block,control:r.original.hash,arm:view,hash:chosen.hash,input:chosen.input,link:chosen.link},null,2))+'</pre></details>'
    $('analysis').innerHTML=html
  }
  $('analysis').onclick=e=>{
    const a=e.target.closest('[data-arm]')?.dataset.arm
    if(a){view=a;display(Number($('board').value))}
  }
  for(const ctrl of [...checks,...['base','players','criterion','match'].map($)])ctrl.onchange=()=>{view='';refresh()}
  $('board').onchange=()=>{view='';display(Number($('board').value))}
  $('prev').onclick=()=>{view='';display(Number($('board').value)-1)}
  $('next').onclick=()=>{view='';display(Number($('board').value)+1)}
  $('reset').onclick=()=>{
    for(const c of checks)c.checked=true
    for(const id of ['base','players','criterion','match'])$(id).selectedIndex=0
    active=view=''
    refresh()
  }
  refresh()
}

export function render(data){
  const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>雾河战记 · 七案同局</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f2f5f1;color:#1d3c35;font:14px/1.62 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
header{background:#133e37;color:#f8f9f3;border-bottom:4px solid #d2a359;padding:18px 0 22px}header span{display:inline-block;color:#ffe6ae;letter-spacing:.07em;font-weight:bold}
header div,main{max-width:1140px;margin:auto;padding:0 22px}h1,h2,h3,p{margin:0}h1{font:700 30px/1.6 Georgia,"SimSun",serif}h2{font-size:18px}h3{font-size:15px}h3 span{font-size:12px;color:#6d7f76;font-weight:normal}
p{margin:6px 0}section{background:#fff;border:1px solid #d9e5dd;border-radius:11px;padding:16px 20px;margin-top:15px}
.flex{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;margin:7px 0;text-align:right}
td,th{padding:6px 10px;line-height:1.45;border-bottom:1px solid #e1e9e3;white-space:nowrap}th:first-child{text-align:left}
thead{background:#f1f6f2;color:#506961;font-size:12px}.muted,small,footer{color:#597067;font-size:13px}
.active,.notice{background:#eaf4ef}.notice{margin:11px 0;padding:9px 13px;border-left:3px solid #1a725d}
.pos{color:#05775c}.neg{color:#aa3627}#analysis h2:not(:first-child){margin-top:18px}
select,button{font:inherit;cursor:pointer;color:#17493d;background:white;border:1px solid #c8d9ce;border-radius:6px;padding:5px 9px;max-width:100%}
button:hover,select:hover{border-color:#317b5a}button:disabled{opacity:.45;cursor:default}button[aria-pressed=true]{background:#175749;color:white;border-color:#175749}
button:focus-visible,select:focus-visible{outline:3px solid #dbb062;outline-offset:1px}
#arms,.controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:9px 0}
label{display:flex;align-items:center;gap:5px}#arms label{background:#f4f7f3;border-radius:6px;padding:5px 8px;cursor:pointer}
input{accent-color:#10654f}#board{flex:1;min-width:0}#count{font-size:13px;color:#506961}
article{margin:12px 0 12px 6px;padding:0 0 3px 17px;position:relative;border-left:2px solid #cddfd3}
article:before{content:'';position:absolute;left:-6px;top:7px;width:10px;height:10px;border-radius:50%;background:#1f735c}
.columns{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin:7px 0}
.columns div{padding:10px 12px;border-radius:7px;background:#f6f6f1}.columns div+div{background:#e9f4ee}
details{margin-top:7px}summary{color:#26715e;cursor:pointer;font-size:13px}pre{white-space:pre-wrap;overflow-wrap:anywhere}
footer{padding:8px 2px 22px}.empty{padding:15px;text-align:center}
@media(max-width:760px){header div,main{padding:0 11px}section{padding:12px}.columns{grid-template-columns:1fr}td,th{padding:5px 7px}#board{flex:0 0 100%}.controls{gap:6px}#arms label{font-size:13px;padding:4px}}
</style></head><body>
<header><div><span>雾河战记　/　训练集事后观察　·　未用于独立验收</span>
<h1>七案同局</h1><strong id="head"></strong><p id="summary"></p></div></header>
<main><section>
<h2>各方案走到终局的结果</h2><div class="scroll"><table><thead><tr><th>固定方案</th><th>触发席数</th><th>替换指令</th><th>胜场 / 全席</th><th>新增胜</th><th>失去胜</th><th>超时</th></tr></thead><tbody id="statistics"></tbody></table></div>
<p class="muted">七案分别和原局同图、同席、同随机流对照。未触发的席位沿用原结果。新增与失去胜局均相对原局计算。筛选只影响下方逐局对照。</p></section>
<section><div class="flex"><h2>按原局对照</h2><button id="reset">重置筛选</button></div>
<p>选择想并排查看的方案。各方案分别执行，其中“补兵后掩护”先补编队，再干预协同落点。首改起五个回合内最多改三次，每回合至多一次。</p>
<div id="arms"></div>
<div class="controls"><label>原局<select id="base"><option value="">所有结果</option><option value="loss">未胜含超时</option><option value="win">胜</option></select></label>
<label>人数<select id="players"><option value="">全部</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select></label>
<label>所选方案<select id="match"><option value="any">任一</option><option value="all">全部</option></select></label>
<select id="criterion" aria-label="筛选条件"><option value="">无限制</option><option value="flip">改变胜负</option><option value="changed">实际干预</option><option value="multiple">多次干预</option><option value="untouched">未触发</option></select>
<span id="count"></span></div>
<div class="controls"><select id="board" aria-label="地图与席位"></select><button id="prev">上一席</button><button id="next">下一席</button></div>
<div id="analysis" aria-live="polite"></div></section>
<footer><details><summary>档案与复核命令</summary><pre id="foot"></pre></details>
<p>地图、席位和指令偏移从 0 开始。只复核训练存档，未使用开发图或最终验收数据。</p></footer></main>`
  const json=JSON.stringify(data).replaceAll('<','\\u003c')
  return html+'<script>('+browser.toString()+')('+json+')</script></body></html>\n'
}

export function report({count=1,verify=false}={}){
  const data=collect(count),html=render(data)
  const path=join(home,'七案同局-前'+count+'块.html')
  if(!verify&&!existsSync(path))writeFileSync(path,html,{flag:'wx'})
  assert.equal(digest(readFileSync(path,'utf8')),digest(html),'Report differs from archived outcomes')
  return {path,hash:digest(html),count,seats:data.rows.length}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'}}})
  console.log(report({count:Number(v.count??1),verify:v.verify}))
}
