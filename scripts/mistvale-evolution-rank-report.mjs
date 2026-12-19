// Project frozen studies without importing the game or exposing seeds.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {compare} from './mistvale-evolution-rank-stats.mjs'

const home=new URL('../training/mistvale/evolution/rank/',import.meta.url)
const file=new URL('策略分布.html',home)
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
const read=name=>JSON.parse(readFileSync(new URL(name+'.json',home),'utf8'))
function game({win,timeout,rounds,actions,losses}){
  assert.ok([rounds,actions,losses].every(v=>Number.isSafeInteger(v)&&v>=0))
  return [win?0:timeout?2:1,rounds,losses,actions]
}
export function project(study,dev,config,proof,growth,robust,transfer){
  assert.equal(digest(growth),'c05ce96017885a0d06cdfd30bf475afbcf3f0f52709f00e6d392d5ad55610930')
  assert.equal(digest(robust),'1c6cd8af4b820f342d6d99095008e4a4f59901d8acaa7fc787f5b2957bf13f98')
  assert.equal(digest(transfer),'5c3c02cc83edef62ff74e5d7b429a20212189fe0644939243deeb29b2d32b1d2')
  assert.equal(digest(study),proof.source)
  assert.equal(digest(config),dev.key)
  const order=['base','shared','city']
  assert.deepEqual(dev.rows.map(({i,seat,players})=>({i,seat,players})),config.tasks)
  assert.deepEqual(report(dev.rows,order),dev.stats)
  const lookup=new Set(proof.games.map(g=>g.link))
  const search=study.rows.map(r=>{
    const games=[r.ranked[0],r.random[0],r.guided[0]]
    for(const t of games)assert.equal(lookup.has(t.link),t.win)
    return [r.id,r.players,games[0].seat,r.stage,games.map(game)]
  })
  for(const s of Object.values(study.stats)){
    const {left,right,...statistics}=s
    const paired=study.rows.map(t=>({...t,ranked:t[left],random:t[right]}))
    assert.deepEqual(statistics,compare(paired))
  }
  const arena=dev.rows.map((r,i)=>{
    const other=growth.rows[i]
    assert.equal(other.link,r.link)
    const games=[...order.map(k=>game(r.results[k])),game(other.results.growth)]
    return [String(r.i),r.players,r.seat,r.mode,games]
  })
  const repeat=robust.games.filter(t=>t.role==='base').map(t=>{
    const other=robust.games.find(g=>g.role==='primary'&&t.stage===g.stage&&t.i===g.i&&t.stream===g.stream)
    assert.equal(other.combat,t.combat)
    assert.equal(other.seat,t.seat)
    return [t.stage+'-'+t.i,t.players,t.seat,t.stream,[game(t),game(other)]]
  })
  const next=transfer.rows.map(t=>[t.id,t.players,t.ranked[0].seat,t.stage,[game(t.random[0]),game(t.ranked[0])]])
  return {arena,repeat,next,search:search.sort((a,b)=>a[3]-b[3]||+a[0].split('-')[1]-b[0].split('-')[1]),
    keys:[digest(dev)+' / '+digest(growth),proof.source,digest(robust),digest(transfer)]}
}

function show({arena,search,repeat,next,keys}){
  const el=id=>document.getElementById(id)
  const outcomes=['胜','负','超时']
  const pct=x=>(100*x).toFixed(1)+'%'
  const fmt=x=>x.toLocaleString('zh-CN')
  const ratio=(v,n)=>n?pct(v/n):'—'
  const radios=[el('dev'),el('train'),el('repeat'),el('next')]
  let study=0
  const subset=()=>[arena,search,repeat,next][study]
  const names=()=>[['原始基准','共享策略','城市侧翼','接敌培养'],['原排序','均匀抽选','学习排序'],
    ['原始基准','逐图赢法'],['侧翼集结','接敌培养']][study]
  const title=k=>study===2?'随机流 '+k:study?'阶段 '+k:k==='city'?'城市模式':'战争模式'
  function change(i){
    study=i
    radios.forEach((r,k)=>r.setAttribute('aria-pressed',String(k===i)))
    el('part').hidden=i===3
    el('part').innerHTML='<option value="">全部'+(i===2?'随机流':i?'阶段':'模式')+'</option>'+
      [...new Set(subset().map(r=>r[3]))].map(k=>'<option value="'+k+'">'+title(k)+'</option>').join('')
    el('players').value=''
    el('differences').checked=false
    el('intro').textContent=[
      '36 张开发图，逐图轮换全部席位。对手均为 V13.12。接敌培养是同一批图上的追加试验。',
      '只看前三轮未赢的训练图。三种方法各选一个程序，由 AI 从同一开局走到终局。每张图只占一行。',
      '18 张已经找到赢法的训练图，每图使用 4 条新随机流。逐图固定原先获胜最快的程序，每行是一对复测结果。',
      '第九阶段有 51 张图在追加搜索前未胜。两种从其他图得到的规则分别从同一开局走到终局。'][i]
    el('key').textContent=keys[i]
    draw()
  }
  function draw(){
    const n=el('players').value,p=el('part').value
    const rows=subset().filter(r=>(!n||r[1]===+n)&&(!p||String(r[3])===p))
    const N=rows.length
    const union=rows.filter(r=>r[4].some(t=>!t[0])).length
    el('count').textContent=new Set(rows.map(r=>r[0])).size+' 张图 · 每种方法 '+N+' 局'
    el('union').textContent='有 '+union+' 行至少一种方法获胜。逐局挑赢家只用于衡量互补性。'
    el('summary').innerHTML=names().map((name,i)=>{
      const counts=outcomes.map((_,j)=>rows.filter(r=>r[4][i][0]===j).length)
      const gained=rows.filter(r=>!r[4][i][0]&&r[4][0][0]).length
      const lost=rows.filter(r=>r[4][i][0]&&!r[4][0][0]).length
      const cost=rows.reduce((s,r)=>s+r[4][i][3],0)
      return '<article><div class="line"><b>'+name+'</b><strong>'+ratio(counts[0],N)+'</strong></div>'+
        '<div class="bar">'+counts.map((x,j)=>'<i class="s'+j+'" style="width:'+ratio(x,N)+'"></i>').join('')+'</div>'+
        '<div class="line">'+counts.map((x,j)=>'<span class="c'+j+'">'+outcomes[j]+' '+x+'</span>').join('')+'</div>'+
        '<div class="meta">'+(i?'较'+names()[0]+'多赢 '+gained+' 局，丢掉 '+lost+' 局':'同图同席对照组')+
        '<br>合计 '+fmt(cost)+' 条指令</div></article>'
    }).join('')
    const view=rows.filter(r=>!el('differences').checked||new Set(r[4].map(t=>!t[0])).size>1)
    el('rowCount').textContent='逐局对照 · '+view.length+' 行'
    el('heading').innerHTML='<tr><th>地图 / 席位</th>'+names().map(name=>'<th>'+name+'</th>').join('')+'</tr>'
    el('rows').innerHTML=view.map(([id,players,seat,part,results])=>
      '<tr><th>'+id+' / '+(seat+1)+'<small>'+players+' 方 · '+title(part)+'</small></th>'+
      results.map(([state,turns,losses,cost])=>'<td><b class="c'+state+'">'+outcomes[state]+'</b>　'+turns+
        ' 回合<small>损失 '+losses+' · '+fmt(cost)+' 条指令</small></td>').join('')+'</tr>').join('')||
      '<tr><td colspan="'+(names().length+1)+'">没有符合条件的对局</td></tr>'
  }
  radios.forEach((r,i)=>r.onclick=()=>change(i))
  for(const id of ['part','players','differences'])el(id).onchange=draw
  change(0)
}
export function render(data){
  return `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>雾河战记 · 策略分布</title><style>
*{box-sizing:border-box}body{margin:0;color:#182f37;background:#eff3ee;font:15px/1.65 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{width:min(1100px,94vw);margin:auto;padding:42px 0}header,.line,nav{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
p{margin:8px 0 18px;color:#476069}h1{font-size:clamp(26px,4vw,39px);margin:2px 0 6px;letter-spacing:.03em}
header span{color:#236456;font-weight:700;letter-spacing:.16em}button,select{font:inherit;color:inherit;border:1px solid #aab9b5;border-radius:8px;padding:6px 14px;background:#fff;cursor:pointer}
button[aria-pressed=true]{background:#164d4c;border-color:#164d4c;color:white}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #bc6e29;outline-offset:3px}
#summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(232px,1fr));gap:14px;margin-top:18px}
article,.scroll{border-radius:12px;background:white;border:1px solid #d2ddd7}article{padding:18px 20px}strong{font-size:26px}.bar{display:flex;height:14px;border-radius:6px;overflow:hidden;margin:12px 0 6px}
.s0{background:#188770}.s1{background:#bb6054}.s2{background:#d39d30}.c0{color:#006653}.c1{color:#9e372d}.c2{color:#845300}
.meta,small,footer{color:#4c6267;font-size:13px}.meta{border-top:1px solid #e1e8e3;margin-top:15px;padding-top:10px}h2{font-size:19px}small{display:block}
.scroll{overflow:auto;max-height:65vh}table{width:100%;min-width:695px;border-spacing:0;text-align:left}th,td{padding:11px 18px;border-bottom:1px solid #e1e8e3}
thead{position:sticky;top:0;background:#e1ebe6}tbody tr:hover{background:#f7f9ef}footer{padding-top:18px;overflow-wrap:anywhere}
@media(max-width:780px){#summary{grid-template-columns:1fr}main{padding-top:18px}article{padding:12px 16px}.bar{margin-top:4px}strong{font-size:22px}}</style>
<main><header><div><span>雾河战记　/　AI 实验记录</span><h1>策略的胜负分布</h1></div>
<nav><button id="dev">新图全席位</button><button id="train">未胜图搜索</button><button id="repeat">同图复测</button><button id="next">第九阶段</button></nav></header>
<p id="intro"></p><div class="line"><nav><select id="players" aria-label="对局人数"><option value="">全部人数</option><option value="2">双人</option><option value="3">三方</option><option value="4">四方</option></select>
<select id="part" aria-label="对局分组"></select></nav><b id="count"></b></div>
<div id="summary" aria-live="polite"></div><p id="union"></p>
<div class="line"><h2 id="rowCount"></h2><label><input type="checkbox" id="differences"> 表中只显示部分方法获胜的局</label></div>
<div class="scroll" tabindex="0"><table><thead id="heading"></thead><tbody id="rows"></tbody></table></div>
<footer>席位从 1 开始，地图编号沿用训练与开发记录。损失只计己方，指令数包含所有席位。超时计作未胜。
勾选表格上方的复选框不影响汇总。结果仅用于开发分析。<br>数据摘要　<code id="key"></code></footer>
</main><script>(${show.toString()})(${JSON.stringify(data).replaceAll('<','\\u003c')})</script></html>
`.replaceAll('\r\n','\n')
}

if(import.meta.main){
  const {values:{verify}}=parseArgs({options:{verify:{type:'boolean'}}})
  const data=project(read('summary'),read('dev/batch-0/summary'),read('dev/batch-0/config'),read('confirmed/summary'),
    read('growth/summary'),read('robust/summary'),read('transfer/river-9/summary'))
  const html=render(data)
  if(!verify&&!existsSync(file))writeFileSync(file,html,{flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html))
  console.log(JSON.stringify({search:data.search.length,arena:data.arena.length,keys:data.keys}))
}
