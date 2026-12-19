// Matched retrospective analysis. Each chosen game is a timeout following
// an earlier successful elimination. No training or controller entry point.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {archive} from './mistvale-evolution-pivot-audit-data.mjs'
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const arms=['staged','detach']
const labels={staged:'原局',detach:'集火'}
const shot=t=>t.a.kind==='attack'

function stats(row,arm){
  const {seat,players,change}=row,foe=players-1
  const {turns,actions,result,after}=row[arm]
  const boundary=row.staged.result.rounds
  assert.equal(boundary,change.round+8)
  const stop=turns.find(t=>t.k===seat&&t.r===boundary)
  const start=turns[0]
  assert.equal(start.j,change.offset)
  const initial=start.before[seat],last=stop.before[seat]
  const prefix=actions.filter(a=>a.j<stop.j),ours=prefix.filter(t=>t.k===seat)
  const reinforcements=ours.filter(t=>['recruit','hireHero'].includes(t.a.kind))
  const added=new Set(reinforcements.flatMap(t=>t.added.map(u=>u.id)))
  assert.equal(added.size,reinforcements.length)
  assert.equal(added.size,sum(prefix,t=>t.added.filter(u=>u.seat===seat).length))
  const casualties=prefix.flatMap(t=>t.wounds.filter(w=>w.down&&w.seat===seat))
  const newLoss=casualties.filter(w=>added.has(w.id)).length
  assert.equal(casualties.length,last.losses-initial.losses)
  const veterans=initial.n-(casualties.length-newLoss)
  assert.equal(veterans+added.size-newLoss,last.n)
  assert.ok(initial.leader&&last.leader&&last.leader.id===initial.leader.id&&!added.has(initial.leader.id))
  const rival=ours.filter(t=>shot(t)&&t.target?.seat===foe)
  const boss=rival.filter(t=>t.target.type==='leader')
  const first=ours.filter(t=>shot(t)&&t.target?.type==='leader'&&t.r===change.round)
  assert.equal(first.at(-1).targetHP,0)
  const buyers=reinforcements.filter(t=>t.a.kind==='hireHero')
  const series=turns.filter(t=>t.k===seat).map(({r,j,before})=>{
    const a=before[seat],b=before[foe]
    return {r,j,n:a.n,hp:a.hp,lord:a.leader.hp,villages:a.villages,gold:a.gold,income:a.ownIncome,
      remaining:b.n,foeHP:b.hp,enemyLord:b.leader.hp,nearest:a.nearest,at8:a.at8,
      losses:a.losses-initial.losses,foeLosses:b.losses-start.before[foe].losses}
  })
  const enemyHits=actions.filter(t=>t.k===seat&&shot(t)&&t.target?.seat===foe&&t.target.type==='leader')
  const hits=enemyHits.map(t=>({j:t.j,r:t.r,id:t.actor.id,pre:t.target.hp,post:t.targetHP,
    retaliationDeath:t.remaining===0,stage:t.stage,kill:t.estimate.kill,loss:t.estimate.loss}))
  return {initial:initial.n,cut:boundary,cutOffset:stop.j,firstTarget:first.at(-1).target.id,
    removedAt:first.at(-1).j,firstShots:first.length,hires:buyers.length,distinct:new Set(buyers.map(t=>t.a.hero)).size,
    recruits:added.size-buyers.length,goldCost:sum(reinforcements,t=>t.cost),newLoss,oldLoss:casualties.length-newLoss,
    veterans,allLoss:casualties.length,n:last.n,income:last.ownIncome,foeLoss:stop.before[foe].losses-start.before[foe].losses,
    lordHit:sum(prefix,t=>sum(t.wounds.filter(w=>w.seat===seat&&w.type==='leader'),w=>w.damage)),
    attacks:rival.length,boss:boss.length,bossDamage:sum(boss,t=>t.target.hp-t.targetHP),
    gap:last.nearest,close:last.at8,foeLord:stop.before[foe].leader.hp,
    wind:ours.filter(t=>t.a.kind==='use'&&t.a.item==='tailwind').map(t=>t.r),
    hits,series,end:{reason:result.reason,round:result.rounds,ourN:after[seat].n,ourHP:after[seat].hp,
      ourLord:after[seat].leader.hp,foeN:after[foe].n,foeHP:after[foe].hp,foeLord:after[foe].leader?.hp??0}}
}
function cases(evidence){
  const rows=evidence.map(r=>({i:r.i,seat:r.seat,change:r.change,...Object.fromEntries(arms.map(a=>[a,stats(r,a)]))}))
  const [three,four]=rows
  assert.deepEqual(rows.map(t=>[t.i,t.seat]),[[1825,0],[1781,1]])
  for(const t of rows){
    assert.equal(t.staged.firstTarget,t.detach.firstTarget)
    assert.equal(t.detach.veterans,1)
    assert.equal(t.detach.close.length,0)
    assert.equal(t.staged.close.length,2)
    assert.equal(t.detach.end.reason,'timeout')
    assert.ok(t.detach.end.ourLord>0&&t.detach.end.foeLord>0)
  }
  assert.deepEqual(three.staged.hits.map(t=>t.id),[53,101,105,101])
  assert.equal(three.detach.hits.length,0)
  assert.equal(four.staged.hits.at(-1).id,111)
  const strikes=four.detach.hits.filter(t=>t.r===27)
  assert.ok(strikes.every(t=>!t.stage&&t.kill===0))
  assert.deepEqual(strikes.filter(t=>t.retaliationDeath).map(t=>t.id),[122,97,85])
  const watch=[[1358,1359,1381,1864,1928],[1358,1360,1361,1374,1389,1428],
    [1711,1712,1754,1826,1887,1960],[1258,1592,1593,1597,1616,1764,1765,1766,1768,1770,1810,2068]]
  for(const [j,t] of rows.entries())for(const [p,arm] of arms.entries()){
    const arr=evidence[j][arm].actions
    t[arm].keyActions=watch[2*j+p].map(offset=>arr.find(a=>a.j===offset))
    assert.ok(t[arm].keyActions.every(Boolean))
  }
  return rows
}
function report(rows,index){
  const [a,b]=rows
  const table=rows.flatMap(t=>arms.map(name=>{
    const x=t[name]
    return [t.i,labels[name],x.hires+' / '+x.recruits,x.goldCost,x.newLoss,x.veterans+' / '+x.initial,
      x.allLoss+' / '+x.foeLoss,x.income,x.attacks+' / '+x.boss,x.close.length+' / '+x.gap,x.foeLord].join(' | ')
  }))
  const risky=b.detach.hits.filter(t=>t.r===27&&t.retaliationDeath)
  const pct=x=>(100*x).toFixed(1)+'%'
  const loss=r=>r.series.find(t=>t.r===28).losses-r.series.find(t=>t.r===27).losses
  return ['# 两场集火后超时的同席复盘','',
    '两局都按时击倒了最初集火的敌方领主，己方领主也活到终局。差距出在后续战线。到原局获胜轮开始，两个集火版本都只剩己方领主还属于首次分歧时的队伍，最终敌方领主 8 格内已没有己方战兵。原局各有两人在该范围，最后一击也都出自原有成员。','',
    '本报告按结果选取两场开发对局，不能据此推断总体胜率或认定某一步必然导致超时。未拟合参数、未重打分支、未改变封存策略。','',
    '## 同一时间窗','',
    '从第一条不同指令起，计到原局获胜轮我方第一条指令前。两场都跨 8 轮。原局为 staged，集火为 detach，所有其他席位均为 staged。席位和指令偏移从 0 起算。','',
    '地图 | 版本 | 雇佣 / 招募 | 补员金币 | 新兵阵亡 | 原队存活 / 原人数 | 我方 / 末敌阵亡 | 静态收入 | 打末敌 / 打其领主 | 近兵 / 最近距离 | 末敌领主 HP',
    '---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:',
    ...table,'',
    '补员金币是雇佣、招募命令实际扣金之和。阵亡按引擎损失数并与逐单位扣血核对。原队含领主。末敌指原局最终淘汰、集火局仍存活的同一对手。攻击只计普通攻击指令。近兵为距末敌领主不超过 8 格的己方非领主存活单位，按实战坐标事后测距，不保证视野或下步可达。距离、静态收入与血量均取窗口终点。','',
    '## 1825 / 席 0 · 第 30 轮分歧','',
    '两版都在第 30 轮清掉 7 号领主。集火只用 '+a.detach.firstShots+' 次普攻，原局用 '+a.staged.firstShots+' 次。集火先手加快了当轮击杀，但打乱了另一路的救援。','',
    '- 原局 #1358，112 用 bloom 将 101 从 7 HP 补到 25。#1359，101 击杀 132 后余 13 HP，随后升级，#1381 晋升后达到 69 HP。第 37 轮 #1864 打末敌领主 44 HP，第 38 轮 #1928 由 101 终结。','- 集火 #1358 至 #1360 先击倒领主，交回常规控制器。101 带着 7 HP 移动两次，112 在 #1374 主动攻击时阵亡，101 在 #1428 被 116 击杀。到第 38 轮双方各补 18 人，集火版静态收入更高，但从未普攻击中末敌领主。第 39 轮超时，己方 1 人 35 HP，末敌 21 人 934 HP。','',
    '## 1781 / 席 1 · 第 22 轮分歧','',
    '两版都在第 22 轮清掉 13 号领主，集火还提前一轮淘汰另一方。观察到的差距是增援时点、进攻时的兵力消耗与后续收入。','',
    '- 窗口内原局使用顺风补给 '+b.staged.wind.length+' 次，集火版 '+b.detach.wind.length+' 次。原局第 27 轮 #1711，120 将 111 从 15 HP 补至 30，111 反攻击杀 108 并晋升，最后在 #1960 结束对局。集火版第 22 轮就让 111 额外前进，第 25 轮 #1597 晋升后有 50 HP，#1616 被 83 击杀。','',
    '- 第 27 轮集火版已回退到常规控制器。对最终领主发起 4 次普攻，把 81 HP 打到 43。'+risky.map(t=>t.id+' 号（#'+t.j+'）').join('、')+'的单次反击阵亡概率依次为 '+risky.map(t=>pct(t.loss)).join('、')+'，单次击杀概率均为零，三人均死于本次交换。第一名攻击者 121 也在 #1810 阵亡。该轮己方死 '+loss(b.detach)+' 人，原局死 '+loss(b.staged)+' 人。第 32 轮最后一次普攻击中该领主，超时前领主恢复到 93 HP。第 50 轮己方仍有 16 人 607 HP，末敌 7 人 287 HP。','',
    '## 下一步要检验的机制','',
    '领主战会自动清除已淘汰阵营。两例均未见因漏清残兵或己方领主阵亡而失败。1825 的补员和金币不短缺，1781 在第 30 轮的村庄和收入落后，但两版对末敌造成的阵亡数相同。最值得在新训练图对照的是先救援有升级机会的前线成员，再比较集火后还有多少作战单位能扛过反击并继续进攻。单次阵亡概率取攻击前公开视图的引擎预览，不能相乘当成整轮概率。','',
    '## 复核','',
    '    node scripts/mistvale-evolution-pivot-audit-data.mjs --verify',
    '    node scripts/mistvale-evolution-pivot-audit-report.mjs --verify','',
    'plan.json 绑定封存来源。evidence.json 保留四条实战从分歧起的指令、战损与轮初状态，summary.json 提供逐轮指标和关键指令。四条原始轨迹均从开局按引擎逐令重放并核对终局。证据摘要为 '+index.evidence+'。',''].join('\n')
}
export function analyze(verify=false){
  const {dir,evidence,index}=archive({readOnly:true})
  const rows=cases(evidence),revision=version([import.meta.url])
  const summary={revision,index,rows}
  write(dir,'summary',summary,verify)
  store(dir,'README.md',report(rows,index),verify)
  return {dir,digest:digest(summary)}
}
if(import.meta.main)console.log(analyze(process.argv.includes('--verify')))
