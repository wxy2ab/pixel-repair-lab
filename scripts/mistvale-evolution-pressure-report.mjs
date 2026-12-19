// A static review of complete paired games. Export only the public
// decisions and the aggregate observations needed to inspect the claim.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {M} from './mistvale-v13-auto-search.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {snapshot,summarize} from './mistvale-evolution-pressure-audit.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {dir as fit,frozen} from './mistvale-evolution-pressure-fit.mjs'

const revision=version([import.meta.url,...['pressure-audit','pressure-games','pressure-fit','campaign-stats']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const read=file=>JSON.parse(readFileSync(file,'utf8'))
export function ranks(){
  const key=frozen().key
  const parts=[3,4,5,6].map(i=>{
    const item=read(join(fit,'search-'+i,'summary.json'))
    assert.equal(item.key,key)
    assert.equal(item.index,i)
    return item.report
  })
  return Object.fromEntries(Object.keys(parts[0]).map(k=>{
    const a=parts.map(t=>t[k].result),cycles=a.reduce((n,t)=>n+t.learned.cycles,0)
    const score=m=>a.reduce((n,t)=>n+t[m].top1*t[m].cycles,0)/cycles
    return [k,{cycles,learned:score('learned'),arrival:score('arrival'),gap:score('gap'),power:score('power')}]
  }))
}
export function turns(trace,offset){
  const [seat,round]=trace[offset],out=[]
  for(let j=offset;j<trace.length&&out.length<6;j++){
    const [k,r,a]=trace[j]
    if(k!==seat||r!==round)break
    const value=a.kind==='move'?[a.x,a.y]:a.target??a.hero??a.type??a.op??a.branch??null
    out.push([a.kind,a.id??null,value])
  }
  return out
}
export function collect(indices){
  const all=[],rows=[],source=[]
  for(const index of indices){
    assert.ok(index>=3)
    const set=snapshot(index),db=trials.readTrial('search-'+index,'divert')
    assert.equal(set.summary.source,db.summary.hash)
    source.push(set.summary.hash)
    all.push(...db.rows)
    for(const t of set.rows){
      const job=db.jobs[t.j],{row,data}=trials.unpack(job)
      assert.deepEqual(row,db.rows[t.j])
      assert.deepEqual(row.results,t.results)
      const unit=M.baseRank({side:0,type:t.control.type,branch:0}).name
      const steps=[job.base,data].map(g=>turns(g.trace,t.event.offset))
      const role=t.event.screen?'front':t.event.heal?'heal':t.event.reach>1?'range':'other'
      rows.push({...t,steps,unit,role})
    }
  }
  assert.equal(new Set(all.map(t=>t.terrain)).size,indices.length*36)
  const scores=report(all,['control','trial'])
  assert.equal(rows.length,scores.all.pairs.trialVsControl.changed)
  const stats=summarize(rows)
  const roles=Object.fromEntries([...Map.groupBy(rows,t=>t.role)].map(([r,a])=>[r,summarize(a)]))
  return {revision,indices,source,stats,roles,scores,ranks:ranks(),rows}
}
function client(data){
  const $=id=>document.getElementById(id)
  const {scores,rows}=data
  let lng='zh',pick=rows.find(r=>r.swung>0)??rows[0]
  const t=(a,b)=>lng==='zh'?a:b
  const role=k=>({front:t('前排','Front'),heal:t('治疗','Heal'),range:t('远程','Ranged'),other:t('其他','Other')})[k]
  const end=a=>a?'('+a.slice(0,2).join(', ')+')':'—'
  const spot=a=>end([a.x,a.y])
  const pct=v=>(100*v).toFixed(1)+'%'
  const outcome=g=>g.win?t('胜','Win'):g.timeout?t('超时','Timeout'):t('负','Loss')
  const command=([kind,id,v])=>{
    const title={move:'移动',attack:'攻击',skill:'技能',bond:'羁绊',end:'结束',promote:'晋升',levelHero:'英雄升级',
      recruit:'招募',hireHero:'雇佣',economy:'经济',order:'命令',item:'道具'}[kind]
    return t(title??kind,kind)+(id==null?'':' #'+id)+(v==null?'':Array.isArray(v)?' → '+end(v):' · '+v)
  }
  const add=(parent,tag,txt,cls='')=>{
    const node=document.createElement(tag)
    node.textContent=txt
    node.className=cls
    parent.append(node)
    return node
  }
  const stat=(parent,name,value)=>{
    const div=add(parent,'div','','stat')
    add(div,'small',name)
    add(div,'b',value)
  }
  function detail(r){
    $('detail').replaceChildren()
    if(!r)return
    const p=$('detail'),e=r.event
    add(p,'h2',t('第 '+r.i+' 图 · 第 '+(r.seat+1)+' 席','Map '+r.i+' · Seat '+(r.seat+1)))
    add(p,'p',t('第 '+e.round+' 回合','Turn '+e.round)+' · '+r.unit[lng]+' #'+e.action.id+' · '+role(r.role)+' · '+end(r.control.from))
    const pair=add(p,'div','','pair')
    for(const [z,k] of ['control','trial'].entries()){
      const col=add(pair,'div','','col'),tr=r[k],g=r.results[k],f=z?e.after:e.before
      add(col,'small',z?t('换位后','Reroute'):t('原走法','Original'))
      add(col,'h3',outcome(g)+' · '+g.rounds+t(' 回合',' turns'))
      const cell=(a,b)=>{const line=add(col,'div','','line');add(line,'span',a);add(line,'b',b)}
      cell(t('首个落点','First move'),spot(z?e.action:e.original))
      cell(t('预计被集火','Forecast focus'),pct(f.focus))
      cell(t('预计离场','Forecast removal'),pct(f.lost))
      cell(t('实际回合末','End position'),end(tr.end))
      cell(t('随后移动次数','More moves'),tr.moved)
      cell(t('随后输出次数','Attacks'),tr.attack)
      cell(t('被指向次数','Incoming orders'),tr.hits)
      cell(t('返回时仍在场','Still present'),tr.lost?t('否','No'):t('是','Yes'))
      cell(t('期间全队损失','Window losses'),tr.losses)
      cell(t('终局累计损失','Game losses'),g.losses)
      add(col,'h4',t('分叉起的同回合指令','Orders from divergence'))
      for(const a of r.steps[z])add(col,'div',command(a),'order')
    }
    if(r.trial.end&&end(r.trial.end)===end(r.control.end))
      add(p,'p',t('回合末落点相同。请对照分叉后的行动顺序，胜负差异不能单独归因于地形。','The unit ended on the same cell. Compare the changed orders before attributing results to terrain.'),'note')
    add(p,'p',t('最多显示六条指令。实际统计从分叉起，到下次己方开始或终局。被指向只算主动攻击和攻击技能的首要目标。','Up to six orders are shown. The reply window ends at the next own turn or game end. Only primary attack and offensive skill targets count.'),'foot')
  }
  function paint(){
    document.documentElement.lang=lng
    $('title').textContent=t('换一步，整局会怎样','How one move changes a game')
    $('sub').textContent=t('训练图逐席重放。同一开局、席位、对手与战斗随机状态，只动第一处走位，再交还原 AI。每席均打到终局。','Paired training games with identical starts, seats, rivals and combat random states. After one changed move, the original AI plays to the end.')
    $('lang').textContent=t('English','中文')
    const totals=$('totals'),s=scores.all
    totals.replaceChildren()
    stat(totals,t('地图 / 席位','Maps / seats'),s.maps+' / '+s.games)
    stat(totals,t('原走法胜局','Original wins'),s.arms.control.wins)
    stat(totals,t('换位方案胜局','Reroute wins'),s.arms.trial.wins)
    stat(totals,t('败转胜 / 胜转败','Gains / losses'),data.stats.won+' / '+data.stats.lost)
    const filter=$('filter'),f=filter.value||'any'
    filter.replaceChildren()
    for(const [k,v] of Object.entries({any:t('全部分叉','All changes'),won:t('败转胜','Loss to win'),lost:t('胜转败','Win to loss'),
      same:t('最终同格','Same end cell'),saved:t('避免离场','Saved'),front:role('front'),range:role('range'),heal:role('heal')})){
      const op=add(filter,'option',v);op.value=k
    }
    filter.value=f
    $('map').placeholder=t('图号','Map ID')
    const list=rows.filter(r=>(!$('map').value||String(r.i)===$('map').value)&&
      (f==='any'||f==='won'&&r.swung===1||f==='lost'&&r.swung===-1||f==='saved'&&r.control.lost&&!r.trial.lost||
       f==='same'&&r.control.end&&end(r.control.end)===end(r.trial.end)||f===r.role))
    if(!list.includes(pick))pick=list[0]
    $('n').textContent=list.length+' / '+rows.length
    const menu=$('menu')
    menu.replaceChildren()
    for(const r of list){
      const a=add(menu,'button','',r===pick?'selected':'')
      add(a,'span',r.i+' · '+(r.seat+1))
      add(a,'span',r.unit[lng])
      add(a,'span',outcome(r.results.control)+' → '+outcome(r.results.trial),r.swung>0?'up':r.swung<0?'down':'')
      a.onclick=()=>{pick=r;paint();$('menu').querySelector('.selected')?.focus({preventScroll:true})}
    }
    if(!list.length)add(menu,'p',t('没有符合的对局','No matching games'))
    detail(pick)
    $('scope').textContent=t('仅列实际修改的席位。预计值取自走位后的推演局面，后续行动仍可能改变它。席位从 1 开始，坐标从 0 开始。','Only changed seats are listed. Forecasts are made at the first landing. Seats start at 1 and coordinates at 0.')
  }
  $('lang').onclick=()=>{lng=lng==='zh'?'en':'zh';paint()}
  $('filter').onchange=paint
  $('map').oninput=paint
  paint()
}
export function render(data){
  const json=JSON.stringify(data).replaceAll('<','\\u003c')
  return ['<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>雾河战记 · 换位复盘 / Mistvale · Move Review</title><style>',
    '*{box-sizing:border-box}body{background:#f5f4ee;color:#173c40;margin:0 auto;padding:32px 4vw;max-width:1240px;font:15px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}button,select,input{color:inherit;background:white;border:1px solid #c7d5cb;padding:9px 12px;border-radius:7px;font:inherit}button,select{cursor:pointer}button:hover,.selected{background:#d7eee5}#lang{float:right}h1{font-size:clamp(24px,3.4vw,38px)}h2,h3,h4,p,h1{margin:0 0 10px}h3{font-size:21px}h4{margin-top:18px}small,.foot,#scope,#sub{color:#526f70}#totals{display:grid;grid-template-columns:repeat(4,1fr);margin:24px 0;gap:8px}.stat{padding:16px;background:#123f43;border-radius:10px}.stat small{color:#c4e0dd}.stat b{font-size:25px;color:white;display:block}main{display:grid;grid-template-columns:minmax(305px,35%) 1fr;gap:16px}aside,article{background:white;border-radius:12px;padding:18px;min-width:0}header{display:flex;gap:8px;align-items:center;flex-wrap:wrap}input{width:90px}#menu{max-height:620px;overflow:auto;margin-top:10px}#menu button{display:grid;width:100%;grid-template-columns:22% 41% 37%;text-align:left;border:0;border-radius:4px;border-bottom:1px solid #eee;font-size:14px;padding:12px 4px}#menu span:last-child{text-align:right}.up{color:#006944;font-weight:700}.down{color:#ac3e2b;font-weight:700}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.col{padding:12px;background:#f5f7f4;border-radius:8px}.line{display:flex;justify-content:space-between;gap:6px;padding:3px 0}.order{font:13px/1.8 monospace;overflow-wrap:anywhere}.note{background:#fff4d8;color:#764509;padding:10px;margin-top:12px}.foot,#scope{font-size:13px;margin-top:15px}@media(max-width:810px){main{display:flex;flex-direction:column}#menu{max-height:195px}#totals{grid-template-columns:1fr 1fr}body{padding:18px 10px}aside,article{padding:11px}.col{padding:8px;font-size:13px}.line{flex-wrap:wrap}h3{font-size:17px}}',
    '</style><button id="lang"></button><h1 id="title"></h1><p id="sub"></p><div id="totals"></div>',
    '<main><aside><header><select id="filter" aria-label="筛选 / Filter"></select><input id="map" aria-label="图号 / Map ID" type="number"><small id="n"></small></header><div id="menu"></div><p id="scope"></p></aside><article id="detail"></article></main>',
    '<script>('+client.toString()+')('+json+')</script></html>'].join('\n')
}
export function publish(indices,verify=false){
  const data=collect(indices),html=render(data)
  const folder=join(root,'training/mistvale/evolution/pressure-review',digest(data))
  if(!verify)mkdirSync(folder,{recursive:true})
  const files=[['Move-Review.html',html],['summary.json',JSON.stringify({...data,rows:undefined,hash:digest(data.rows)},null,2)+'\n']]
  for(const [name,content] of files){
    const path=join(folder,name)
    if(!verify&&!existsSync(path))writeFileSync(path,content,{encoding:'utf8',flag:'wx'})
    assert.equal(digest(readFileSync(path,'utf8')),digest(content))
  }
  const s=data.scores.all
  console.log(JSON.stringify({folder,...data.stats,wins:[s.arms.control.wins,s.arms.trial.wins],diff:s.pairs.trialVsControl}))
  return {data,folder}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},verify:{type:'boolean'}}})
  publish((v.index??'3,4').split(',').map(Number),v.verify)
}
