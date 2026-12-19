// One standalone view of three different paired experiments. Retain the
// physical seat and the full denominator when comparing policies.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {home,readPanel} from './mistvale-evolution-routing-games.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {choose} from './mistvale-evolution-routing-eval.mjs'
import {summarize} from './mistvale-evolution-routing-support.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const names={base:'原策略',shared:'共享策略',economy:'首都或升级时切换',initial:'选择器 · 初版',updated:'选择器 · 更新一次',
  adaptive:'选择器 · 更新两次',online:'选择器 · 逐批预测',active:'接敌时增益',all:'含未接敌增益'}
const get=name=>read(join(home,name+'.json'))
const compact=({i,seat,players,results})=>[i,seat,players,Object.values(results).map(t=>
  [t.win?0:t.timeout?2:1,t.rounds,t.losses])]
function present(rows,arms,primary,stats){
  const ci={}
  for(const [key,r] of Object.entries({0:stats.all,...stats.byPlayers}))
    ci[key]=r.pairs?.[primary+'VsBase']?.ci95PP??r.ci95PP
  for(const row of rows)assert.deepEqual(Object.keys(row.results),arms)
  return {labels:arms.map(name=>names[name]),rows:rows.map(compact),ci}
}

export function project(){
  const dev=get('evaluation/dev-1-2/summary'),rows=get('evaluation/dev-1-2/decisions')
  assert.equal(digest(rows),dev.data)
  assert.deepEqual(report(rows,dev.arms),dev.stats)
  const train=[]
  for(const index of [0,1]){
    const model=get('models/through-'+(index-1)+'/model')
    const {book}=readPanel('search',index)
    const {forecast,lineage}=get('models/through-'+index+'/summary')
    assert.equal(lineage.at(-1).hash,book.hash)
    assert.equal(forecast.model,digest(model))
    const scores=choose(book.rows,{online:model.gate})
    assert.equal(forecast.wins,scores.filter(t=>t.results.online.win).length)
    train.push(...scores)
  }
  const arms=['base','shared','economy','online']
  const support=['active','all'].map(mode=>{
    const book=get('support/'+mode+'/river-7/outcomes')
    assert.equal(digest(book.rows),book.hash)
    const stats=summarize(book.rows,false)
    assert.deepEqual(stats.all,book.all)
    assert.deepEqual(stats.byPlayers,book.byPlayers)
    return book
  })
  const dual=support[0].rows.map(({i,seat,players,results,reference},j)=>{
    const other=support[1].rows[j]
    assert.deepEqual([i,seat,players,reference,results.base],
      [other.i,other.seat,other.players,other.reference,other.results.base])
    return {i,seat,players,results:{base:results.base,active:results.support,all:other.results.support}}
  })
  return [present(rows,dev.arms,'adaptive',dev.stats),present(train,arms,'online',report(train,arms)),
    present(dual,['base','active','all'],'all',support[1])]
}

function render(studies){
  const el=id=>document.getElementById(id)
  const titles=['开发图 · 全席位','新训练图 · 先预测后更新','第七期 · 增益实验']
  const notes=[
    '72 张开发图，各席轮换对战 V13.12。所有选择器在评分前冻结。主要比较为更新两次的选择器与原策略。',
    '两批各 36 张训练图，各席轮换。每批均由尚未学过该批结果的选择器预测，随后才更新权重。',
    '128 张训练图，每张固定原席位和对手。仅在原策略准备结束回合时追加增益。未触发的对局也计入。'
  ]
  const pct=v=>(v*100).toFixed(1)+'%'
  const signed=v=>(v>0?'+':'')+v.toFixed(1)
  const legend=['胜','负','超时']
  const cell=t=>'<td class="c'+t[0]+'">'+legend[t[0]]+' · '+t[1]+' / '+t[2]+'</td>'
  function refresh(){
    const k=+el('study').value,n=+el('players').value
    const {labels,rows,ci}=studies[k]
    const set=rows.filter(r=>!n||r[2]===n),games=set.length
    el('notes').textContent=notes[k]
    el('panel').textContent=new Set(set.map(r=>r[0])).size+' 张图 · '+games+' 局 / 策略'
    const stats=labels.map((name,i)=>{
      const count=f=>set.filter(r=>f(r[3][i][0],r[3][0][0])).length
      const counts=legend.map((_,j)=>count(x=>x===j))
      const gain=count((x,b)=>x===0&&b!==0),lost=count((x,b)=>b===0&&x!==0)
      const bar=counts.map((v,j)=>'<span class="b'+j+'" style="width:'+pct(v/games)+'"></span>').join('')
      return '<tr><th>'+name+'</th><td class="bar"><div>'+bar+'</div></td><td>'+pct(counts[0]/games)+
        '</td>'+counts.map(v=>'<td>'+v+'</td>').join('')+'<td>'+(i?gain:'—')+'</td><td>'+(i?lost:'—')+'</td></tr>'
    })
    el('stats').innerHTML=stats.join('')
    const net=set.reduce((s,r)=>s+Number(r[3].at(-1)[0]===0)-Number(r[3][0][0]===0),0)
    el('gap').textContent=labels.at(-1)+' 相对原策略 '+signed(100*net/games)+' 个百分点。按整图抽样的 95% 区间为 '+ci[n].map(signed).join(' 至 ')+' 个百分点。'
    el('columns').innerHTML=['地图','人数','席位',...labels].map(name=>'<th>'+name+'</th>').join('')
    const filter=el('filter').value
    const subset=set.filter(r=>{
      const base=!r[3][0][0],last=!r[3].at(-1)[0]
      return filter==='all'||(filter==='gain'?!base&&last:filter==='lost'?base&&!last:r[3].every(t=>t[0]!==0))
    })
    el('shown').textContent=subset.length+' 局'
    el('rows').innerHTML=subset.map(([i,seat,n,results])=>'<tr><th>'+i+'</th><td>'+n+'</td><td>'+(seat+1)+
      '</td>'+results.map(cell).join('')+'</tr>').join('')
  }
  el('study').innerHTML=titles.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')
  for(const k of ['study','players','filter'])el(k).onchange=refresh
  refresh()
}
export const target=join(home,'策略选择对照.html')
export function build({verify=false}={}){
  const data=project()
  const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>雾河战记 · 策略选择对照</title>
<style>
*{box-sizing:border-box}body{font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;margin:0;background:#f5f4ee;color:#1b3340}
main{max-width:1120px;margin:auto;padding:32px 4%}small{letter-spacing:.12em;color:#516a77;font-weight:700}
h1{font-size:clamp(24px,4vw,36px);margin:6px 0 18px}h2{font-size:19px;margin:0}p{color:#49616b;margin:14px 0}
nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-top:24px}b{margin-left:auto}
select{padding:8px;border:1px solid #99acae;border-radius:6px;color:inherit;background:white;font:inherit;max-width:100%}
div.scroll{overflow:auto;background:white;border-radius:9px;border:1px solid #d3dddb;max-height:55vh}
table{width:100%;white-space:nowrap;font-variant-numeric:tabular-nums;border-spacing:0;text-align:right}
th,td{padding:10px;border-bottom:1px solid #e7ecea}th{text-align:left}thead th{background:#183e4c;color:white;position:sticky;top:0;text-align:right}
thead th:first-child{text-align:left}tr:last-child td,tr:last-child th{border:none}.bar{width:35%;min-width:150px}
.bar div{display:flex;height:14px;border-radius:3px;overflow:hidden}
.b0{background:#148275}.b1{background:#96a9b6}.b2{background:#de8938}.c0{color:#00695e;background:#e3f4ec}.c1{color:#516674}.c2{color:#984400;background:#fff3e4}
#gap{padding:10px 14px;border-left:3px solid #148275;background:#e2efe9;color:#20453f}
</style><main><small>雾河战记　/　实战研究</small><h1>换一种策略，能救回多少局？</h1>
<nav><select id="study" aria-label="对照实验"></select><select id="players" aria-label="对局人数"><option value="0">全部人数</option>
<option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select><b id="panel"></b></nav>
<p id="notes"></p><div class="scroll"><table><thead><tr><th>策略</th><th>胜 / 负 / 超时</th><th>胜率</th><th>胜</th><th>负</th><th>超时</th><th>救回</th><th>丢掉</th></tr></thead><tbody id="stats"></tbody></table></div>
<p id="gap"></p><p>每行使用相同地图、席位、对手和起始随机状态。救回指原策略未赢而这一策略取胜，丢掉指原本能赢而这一策略未赢。</p>
<nav><h2>逐局结果</h2><select id="filter" aria-label="逐局筛选"><option value="all">全部对局</option><option value="gain">末行策略救回</option>
<option value="lost">末行策略丢掉</option><option value="none">所有策略均未赢</option></select><b id="shown"></b></nav>
<p>每格显示胜负、结束回合 / 己方损失。席位从 1 开始。逐局筛选不改变上表分母。</p>
<div class="scroll"><table><thead><tr id="columns"></tr></thead><tbody id="rows"></tbody></table></div></main>
<script>(${render.toString()})(${JSON.stringify(data).replaceAll('<','\\u003c')})</script></html>`
  const normalize=s=>s.replaceAll('\r\n','\n')
  if(verify||existsSync(target))assert.equal(digest(normalize(readFileSync(target,'utf8'))),digest(normalize(html)))
  else writeFileSync(target,html,{encoding:'utf8',flag:'wx'})
  const record={data:digest(data),html:digest(normalize(html)),seats:data.map(t=>t.rows.length)}
  write(home,'report',record,verify)
  return record
}
if(import.meta.main)console.log(build(parseArgs({options:{verify:{type:'boolean'}}}).values))
