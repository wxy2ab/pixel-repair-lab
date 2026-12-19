// Reuse the archived hex-map renderer and its public, seat-relative replay.
// This viewer only selects discovered training witnesses. Every counterfactual
// shown in the strip has a complete, independently checked trajectory.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home} from './mistvale-evolution-duty-games.mjs'
import {replay,render} from './mistvale-evolution-duty-report.mjs'
import {run as prefixes} from './mistvale-evolution-duty-prefix.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'

function strip(game,openTurn){
  const el=id=>document.getElementById(id)
  const names={rear:'输出移动',guard:'盾兵补位',fire:'后排开火',counterpress:'前排攻击',medic:'治疗跟进',harrier:'侧翼牵制'}
  function select(k){
    const {result:r}=game.cuts[k],e=game.events[k-1]
    for(const b of el('cuts').children)b.setAttribute('aria-pressed',String(+b.value===k))
    const a=e?.action
    const dest=a?.kind==='move'?' → ('+a.x+', '+a.y+')':a?' → #'+a.target:''
    const action=e?'第 '+e.round+' 回合 · '+names[e.stage]+' #'+a.id+dest:'全程采用原策略'
    el('verdict').textContent=action+'　｜　'+(r.win?'胜利':r.timeout?'超时':'落败')+' · '+r.rounds+' 回合 · 损失 '+r.losses
    const j=e?game.turns.findIndex(t=>t.round===e.round):0
    openTurn(j)
    const frames=el('steps').children
    const count=e?game.turns[j].orders.filter(t=>t.offset<=e.offset&&['rear','guard'].includes(t.stage)).length:0
    if(frames[count])frames[count].click()
  }
  el('cuts').replaceChildren()
  for(const {k,result:r} of game.cuts){
    const b=document.createElement('button')
    b.value=k
    b.textContent=k+' '+(r.win?'胜':r.timeout?'超时':'负')
    b.className=r.win?'won':''
    b.onclick=()=>select(k)
    el('cuts').appendChild(b)
  }
  select(game.cuts.find(t=>t.result.win).k)
}
function template(db){
  let page=render(db)
  function swap(re,to){
    const changed=page.replace(re,()=>to)
    assert.notEqual(changed,page,String(re))
    page=changed
  }
  swap(/单位职责与掩护/g,'难图翻胜 · 行军与补位')
  swap('训练回放　01','训练复盘　02')
  swap('本轮追加指令','本轮职责指令')
  swap(/\$\('meta'\).textContent=[^\n]+/,"$('meta').textContent='仅展示从 69 个历史败局中找到的 4 个胜局。切换指令条数可比较不同终局。回合按钮与棋盘只展示完整方案中的配对移动。'")
  swap(/<p>只含训练图。[^\n]+/,'<p>每局对手、席位、地形和初始随机状态相同。职责计划从回合开始介入，最长五个己方回合。执行指定数量的职责指令后，原策略根据新棋盘继续到终局。未固定后续决策和随机消耗。</p>')
  swap(/<p>九个案例[^\n]+/,'<p>这四局经过胜负筛选，无法估计新图胜率。顶部汇总为 69 张难图的完整方案。坐标和席位从零起算。指令计数只包含职责模块发出的指令。</p>')
  swap('    openTurn(0)','    ;('+strip.toString()+')(game,openTurn)')
  swap('</style>','#strip{margin-top:12px;padding:12px 16px}#cuts{display:flex;flex-wrap:wrap;gap:5px;margin-top:9px}#cuts button{font-size:13px;padding:4px 9px}#cuts .won{background:#d5f1e0;color:#004b42;font-weight:700}#cuts [aria-pressed=true]{outline:2px solid #985218;outline-offset:1px}#verdict{font-weight:700;color:#006454}</style>')
  swap('<div class="layout">','<section id="strip"><div class="split"><h2>执行几条职责指令后交回原策略</h2><div id="verdict" aria-live="polite"></div></div><div id="cuts"></div><small>每个按钮对应一场完整对局。默认选中最短获胜方案。下方棋盘定位到对应回合的配对移动，其他行动列在右侧。</small></section><div class="layout">')
  return page
}
export async function witness(verify=false){
  const {summary,rows}=await prefixes({verify:true})
  const db=trials.readTrial('hard','first'),M=runtime(),remove=installKnownForts(M)
  const cases=[]
  try{
    for(const {id,events} of summary.maps){
      const job=db.jobs.find(j=>j.id===id),{data,row}=trials.unpack(job)
      const results={shared:row.results.control,duty:row.results.trial}
      const entry=replay(M,{proof:job.proof,data,row:{...row,i:id,results}})
      const cuts=rows.filter(t=>t.id===id).map(({k,result})=>({k,result}))
      assert.equal(cuts.length,events.length+1)
      assert.deepEqual(cuts.at(-1).result,results.duty)
      cases.push({...entry,events,cuts})
    }
  }finally{remove()}
  const total=db.rows.length,wins=cases.length
  const input={hash:digest([db.summary,summary]),cases,maps:total,games:total,
    arms:{shared:{wins:0},duty:{wins}},pair:{changed:db.summary.changed,gained:wins,lost:0}}
  const html=template(input),file=join(home,'难图翻胜复盘.html')
  if(!verify&&!existsSync(file))writeFileSync(file,html,{encoding:'utf8',flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html))
  return {file,hash:digest(html),cases:wins,cuts:rows.length}
}
if(import.meta.main)console.log(await witness(process.argv.includes('--verify')))
