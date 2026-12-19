// Retrospective only. Validate sealed traces, never replay the simulation.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {dir} from './mistvale-evolution-contact-expand.mjs'
import {readTrials} from './mistvale-evolution-contact-trials.mjs'
import {roots} from './mistvale-evolution-duel-pursuit.mjs'
import {terminal,validate} from './mistvale-evolution-fork-play.mjs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'

const file=fileURLToPath(new URL('../training/mistvale/evolution/duels/漏掉的胜着.html',import.meta.url))
export function evidence(){
  const j=72,d=join(dir,'pass-1'),json=name=>read(join(d,name+'.json'))
  const t=readTrials('hard'),r=t.rows[j],{point,board,trees}=r.proposal
  const edits=packed(join(d,'edits.json.gz')),{audit,chain}=edits[j]
  const plan=json('plan'),summary=json('summary'),rows=json('rows')
  assert.equal(plan.initial,digest(t.summary))
  assert.equal(summary.key,digest([plan,edits]))
  assert.equal(summary.hash,digest(rows))
  assert.equal(json('seal').key,summary.key)
  assert.deepEqual([r.id,r.j,r.players,r.seat,rows[j].id,point.offset,point.round,point.original.id],
    ['8-95',72,4,2,'8-95',351,16,15])
  const {base,proof}=roots().rows.find(o=>o.id===r.id)
  assert.deepEqual(terminal(base,r.seat),r.original)
  assert.deepEqual(chain,[{point:{...point,options:{wide:[audit.next.action]}},arm:'wide'}])
  const ranks=trees.three.ranks
  assert.deepEqual([audit.count,audit.retained,audit.outside,ranks.length],[91,6,true,6])
  assert.equal(audit.count,trees.three.stats.legal-trees.three.stats.special)
  assert.equal(ranks[0].value,audit.short)
  assert.equal(audit.next.value,audit.omitted)
  assert.ok(!ranks.some(o=>xy(o.action)===xy(audit.next.action)))
  assert.deepEqual(r.aliases,{reset:'reset',one:'one',three:'one',five:'one'})
  const lines=[]
  function add(label,data,outcome){
    const moves=[]
    for(const [s,n,a] of data.trace.slice(point.offset)){
      if(s!==r.seat||n!==point.round)break
      moves.push(a)
      if(a.kind==='end')break
    }
    assert.equal(moves.at(-1).kind,'end')
    lines.push({label,moves,outcome})
  }
  add('原局',base,r.original)
  for(const [arm,label] of [['reset','原步重排'],['one','短名单'],['wide','放宽后']]){
    const wide=arm==='wide',c=wide?chain:[{point,arm}]
    const {data,input,link}=packed(wide?join(d,'games','72.json.gz'):join(t.dir,'games','72-'+arm+'.json.gz'))
    assert.equal(input,digest([base.hash,proof,c]))
    assert.equal(link,digest([input,data]))
    const outcome=validate(base,r.seat,c[0].point,arm,data)
    const entry=rows[j].history.find(e=>e.link===link)
    assert.deepEqual(entry.chain,c)
    assert.deepEqual(entry.result,outcome)
    if(wide)assert.ok(outcome.win&&summary.confirmed.includes(link))
    else assert.equal(link,r.links[arm])
    add(label,data,outcome)
  }
  return {board,lines,audit,ranks,source:summary.hash}
}

function xy(p){return `(${p.x},${p.y})`}
function render({board,lines,audit,ranks,source}){
  const h=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const terrain={'.':['草地','#e9e9cc'],f:['森林','#99c3a3'],w:['水域','#97c9df'],h:['山丘','#e6bd7f'],
    b:['桥','#c1a185'],k:['主堡','#dfa678'],r:['路','#e5d8bb'],v:['村庄','#ebbb84'],m:['险峰','#888'],c:['城墙','#b9b9b9'],'?':['未知','#597078']}
  const tile=p=>terrain[board.tiles[p.y][p.x]]
  const loc=p=>xy(p)+' '+tile(p)[0]
  const cells=[...ranks,audit.next]
  const svg=[]
  for(let y=10;y<=20;y++)for(let x=0;x<=8;x++){
    const p={x,y},u=board.units.find(t=>t.x===x&&t.y===y),i=cells.findIndex(t=>xy(t.action)===xy(p))
    const label=i===6?'新':i===5?'原':i===0?'首':i>=0?i+1:u?.id
    const fill=i===6?'#00654d':i===0?'#a35d00':i===5?'#694a93':i>=0?'#76674b':u?.side?'#ad4835':'#244b77'
    svg.push(`<g transform="translate(${52+x*72},${44+84*(y-10)+42*(x&1)})"><title>${loc(p)} ${u?h(u.name)+' #'+u.id+' · 生命 '+u.hp:''}</title>
      <polygon points="-48,0 -24,-42 24,-42 48,0 24,42 -24,42" fill="${tile(p)[1]}" stroke="#fff" stroke-width="2"/>
      ${label?`<circle r="${i>=0||u.id===15?32:23}" fill="${fill}" stroke="white" stroke-width="3"/><text y="10">${label}</text>`:''}</g>`)
  }
  const moves=a=>a.kind==='move'?'移至 '+xy(a):a.kind==='attack'?'攻击 #'+a.target:a.kind==='promote'?'晋升':h(a.kind)
  const outcome=({label,moves:list,outcome:o})=>`<tr><td>${label}</td><td>${loc(list[0])}</td><td>${o.win?'胜':'负'}</td><td>${o.rounds}</td><td>${o.losses}</td><td>${o.actions}</td></tr>`
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>雾河 · 漏掉的胜着</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:960px;padding:18px;background:#f4f2ea;color:#193b39;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
article,section{background:white;padding:16px;border-radius:12px;margin-bottom:12px}
h1,h2,p{margin:0 0 8px}h1{font-size:25px}h2{font-size:18px}header{color:#41655e}p{color:#42635e}
article{display:grid;grid-template-columns:35% 1fr;gap:18px}svg{width:100%;max-height:520px}text{fill:white;text-anchor:middle;font-size:28px;font-weight:bold}
table{width:100%;border-collapse:collapse;margin-bottom:10px}th,td{padding:5px 3px;border-bottom:1px solid #e2ede7;text-align:right}
td:first-child,th:first-child{text-align:left}tr:last-child td{color:#005f4d;background:#def3eb;font-weight:600}
ul{padding:0;margin:6px 0;list-style:none}li{padding:6px 0;border-bottom:1px solid #e3e8e3}li b{color:#005f4d}
summary{cursor:pointer}code,small{overflow-wrap:anywhere}code{font-size:12px}small{display:block;color:#456154}
@media(max-width:760px){article{display:block}body{font-size:14px;padding:8px}article,section{padding:10px}th,td{font-size:12px;padding:4px 1px}}
</style>
<header>训练难局 8-95　·　四方，席位 2　·　第 16 回合，第 352 条指令</header>
<h1>漏掉的胜着 · 射手走哪一格？</h1>
<p>15 号幽影射手从 (6,19) 出发，生命 25，移力 6。原步进森林 (2,19)。三种深度都另选森林 (5,13)，放宽后选中山丘 (4,15)。四条轨迹在前 351 步完全一致。</p>
<article><div><svg viewBox="0 0 680 975" role="img" aria-label="观察者局部地图，蓝色己方、红色敌方">${svg.join('')}</svg>
<small>蓝色为己方，红色为其他阵营。方位取自行动前的观察者地图，悬停可查坐标和单位。浅绿森林，土黄山丘。</small></div>
<div><h2>预测 · 同样向前看 3 轮</h2>
<p>初筛只留下 6 格，含原步。放宽后为 ${audit.count} 个普通落点打分，仅额外实测 1 个。漏选发生在首步初筛阶段。</p>
<table><thead><tr><th>图标</th><th>位置与地形</th><th>移力消耗</th><th>预测分</th></tr></thead><tbody>
${cells.map((r,i)=>`<tr><td>${['首',2,3,4,5,'原','新'][i]}</td><td>${loc(r.action)}</td><td>${r.cost}</td><td>${r.value.toFixed(2)}</td></tr>`).join('')}</tbody></table>
<p>「首」为初筛第一，「原」为原首步，「新」为放宽后追加。2 至 5 号只有预测。新增落点比原榜首高 ${audit.gap.toFixed(2)} 分，评分不等于胜率。</p>
<p>新方案预判友军 36 号会到 ${xy(audit.next.ally)} 协同。实际同回合，36 号走到 (3,13) 并攻击 27 号。预测只约束首步。</p>
<small>${board.units.filter(u=>[10,15,28,36,9,27].includes(u.id)).map(u=>`#${u.id} ${h(u.name)} ${xy(u)}`).join('　')}</small></div></article>
<section><h2>实战 · 四条轨迹分别走到终局</h2><table><thead><tr><th>方案</th><th>实际首步</th><th>胜负</th><th>回合</th><th>己损</th><th>总指令</th></tr></thead><tbody>
${lines.map(outcome).join('')}</tbody></table>
<p>原局保留行动队列，另外三条轨迹都在第一条移动后重新规划。深度 1、3、5 的首步相同，共用一条短名单实战。总指令计所有阵营。</p>
<h2>同一回合 · 三名射手实际做了什么</h2>
<ul>${lines.map(({label,moves:orders})=>`<li><b>${label}</b>　从分歧到结束共 ${orders.length} 条指令<br>${orders.map((a,i)=>[15,36,28].includes(a.id)?`${352+i} 步 · #${a.id} ${moves(a)}`:'').filter(Boolean).join('　')}</li>`).join('')}</ul>
<p>两种改招里，15 号都在第 379 步攻击了 10 号雾歌海妖。放宽这一局中，15 号下一步晋升，28 号后来换了攻击目标。单局只能说明走法与结果不同，无法分离地形、晋升或后续决策对胜负的影响。</p>
<details><summary>复核来源与轨迹摘要</summary><code>node scripts/mistvale-evolution-contact-case.mjs --verify</code><small>contact-trials hard · j=72 · contact-expand pass-1 · ${source}</small>
${lines.map(l=>`<small>${l.label} ${l.outcome.hash}</small>`).join('')}</details></section></html>`
}
export function report({verify=false}={}){
  const html=render(evidence())
  if(!verify&&!existsSync(file))writeFileSync(file,html,{flag:'wx'})
  assert.equal(digest(readFileSync(file,'utf8')),digest(html))
  return {file,hash:digest(html)}
}
if(import.meta.main)console.log(JSON.stringify(report(parseArgs({options:{verify:{type:'boolean'}}}).values)))
