// No new simulation in this report. Verify all archived links and joint
// prefixes, including identities for every seat without an intervention.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {readdirSync,existsSync} from 'node:fs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {store} from './mistvale-evolution-relief-port.mjs'
import {setup} from './mistvale-evolution-pivot-care-data.mjs'
import {checkPrefix,totals} from './mistvale-evolution-pivot-care-games.mjs'
const home=join(root,'training/mistvale/evolution/pivot-care')
const source=version([import.meta.url,'mistvale-evolution-campaign-stats.mjs','mistvale-evolution-pivot-care-games.mjs'])
const file=(d,f)=>read(join(d,f+'.json'))
function readBatch(index){
  const db=setup(index)
  const folders=readdirSync(home).filter(t=>existsSync(join(home,t,'scan.json'))&&file(join(home,t),'scan').index===index)
  assert.equal(folders.length,1)
  const dir=join(home,folders[0]),scan=file(dir,'scan'),base=file(dir,'plan')
  assert.equal(scan.key,digest(base))
  assert.equal(scan.key,folders[0])
  assert.deepEqual([base.parent,base.summary],[db.key,db.summary])
  const versions=readdirSync(join(dir,'games')).filter(v=>existsSync(join(dir,'games',v,'summary.json')))
  assert.equal(versions.length,1,'Expected a completed native comparison for batch '+index)
  const output=join(dir,'games',versions[0])
  const plan=file(output,'plan'),stats=file(output,'summary'),rows=file(output,'rows')
  assert.equal(stats.plan,digest(plan))
  assert.equal(stats.plan,versions[0])
  assert.deepEqual(plan.stats,scan)
  assert.equal(stats.rows,digest(rows))
  assert.equal(rows.length,54)
  assert.deepEqual(stats.all,totals(rows))
  const points=[]
  for(const [j,row] of rows.entries()){
    const {t,link,game}=db.load(j),name=t.i+'-'+t.seat
    assert.deepEqual([t.i,t.seat,t.players,t.terrain,link],[row.i,row.seat,row.players,row.terrain,row.link])
    assert.deepEqual(row,file(join(output,'seats'),name))
    assert.deepEqual(terminal(game.data,t.seat),row.before)
    const item=file(join(dir,'points'),name),{point}=item
    assert.deepEqual([item.j,item.link],[j,link])
    points.push(item)
    if(!point?.probe.choice){
      assert.equal(row.proof,null)
      assert.deepEqual(row.before,row.after)
      continue
    }
    const actual=packed(join(output,'traces',name+'.json.gz'))
    assert.equal(actual.request,digest([stats.plan,j,link,point]))
    assert.equal(actual.link,digest([actual.request,actual.trial]))
    assert.equal(actual.link,row.proof.link)
    assert.deepEqual(point.probe,actual.trial.log.probe)
    assert.equal(row.proof.prefix,checkPrefix(game.data,actual.trial.data,point,t.seat))
    assert.deepEqual(row.after,terminal(actual.trial.data,t.seat))
  }
  assert.equal(scan.hash,digest(points))
  return {scan,stats,rows,entry:{index,source:scan.key,output:stats.plan,receipt:digest(stats)}}
}
function text(s){
  const {rows,parents,combined,paired}=s,a=combined,b=paired.all.pairs.careVsStaged
  const result=t=>t.win?'胜':t.timeout?'超时':'败'
  const runs=parents.map(t=>t.index).join(' ')
  return ['# 首次集火前先治疗一次','',
    '只用第 '+runs+' 批训练图的领主战。每张地图轮换全部席位，原局采用分阶段部署加集火，对手固定为 V13.12。未读取开发、验收标签，未拟合模型。','',
    '共 '+a.maps+' 图 '+a.seats+' 席。原策略先胜 '+a.staged+' 席，插入治疗后胜 '+a.care+' 席，新增 '+a.gains+'、回退 '+a.losses+'。全席差 '+b.deltaPP.toFixed(2)+' 个百分点，按人数分层整图重采样的 95% 区间为 ['+b.ci95PP.map(t=>t.toFixed(2)).join(', ')+'] 个百分点。小样本只用于训练诊断。','',
    '## 机会与代价','',
    '上轮轮初已在场、生命不高于 60% 且预计可恢复至少 8 点的友军可获治疗。可先移动一次，只考虑已探索路径和非特殊落点。扣除施法者后，原目标仍须达到集火门槛，预计总伤害至少保留九成且射位最多减少一个。治疗后重新计算真实首招。','',
    '批次 | 席位 | 首次集火 | 有伤员 | 有可选治疗 | 保留火力 | 翻胜 | 回退',
    '---|---:|---:|---:|---:|---:|---:|---:',
    ...s.batches.map(({scan,stats})=>[scan.index,scan.seats,scan.active,scan.wounded,scan.legal,scan.eligible,stats.all.gains,stats.all.losses].join(' | ')),'',
    a.triggered+' 席从开局原生重打，其中 '+a.moved+' 席先移动，'+a.sameTarget+' 席同轮继续攻击原定领主。其余 '+(a.seats-a.triggered)+' 席以封存原局作为相同结果。合计阵亡变化 '+a.lossDelta+'，终局轮次变化 '+a.roundDelta+'，超时变化 '+a.timeoutDelta+'。共同前缀内各方指令完全一致。','',
    '图 / 席位 | 原局→治疗 | 施法者→目标 | 原血量 / 上限 | 预计回复 | 首次改动偏移 | 阵亡差 | 轮次差 | 全场指令差',
    '---|---|---|---:|---:|---:|---:|---:|---:',
    ...rows.filter(t=>t.proof).map(t=>{
      const {choice:c,offset}=t.proof,{before:x,after:y}=t
      return [t.i+'/'+t.seat,result(x)+'→'+result(y),c.heal.id+'→'+c.heal.target,c.hp+' / '+c.max,
        c.gain,offset,y.losses-x.losses,y.rounds-x.rounds,y.actions-x.actions].join(' | ')
    }),'',
    '图、席位和偏移从零起算。差值为插入治疗减去原局，阵亡指该席位，指令指所有阵营。雇佣英雄、领主等只要上轮已在场都计入可治疗队员。短局会自然减少阵亡与指令，不能直接解释为治疗效果。','',
    '## 核验','',
    '    node scripts/mistvale-evolution-pivot-care-report.mjs '+runs+' --verify',
    '    node scripts/mistvale-evolution-pivot-care-games.mjs '+runs+' --verify',
    '    node --test tests/mistvale-evolution-pivot-care.test.mjs','',
    '第一条核对证据和汇总。第二条重新检查原始观察、可行性和已保存终局，附加 --repeat 可从头再打所有治疗分支。原始文件可按 summary.json 的 parents 字段，在 pivot-care 下用 source/games/output/traces/图号-席位.json.gz 定位。',''].join('\n')
}
export function summarize(indices,verify=false){
  const parts=indices.map(readBatch),parents=parts.map(t=>t.entry),rows=parts.flatMap(t=>t.rows)
  assert.equal(new Set(rows.map(t=>t.terrain)).size,18*indices.length)
  const combined=totals(rows),paired=report(rows.map(r=>({...r,results:{staged:r.before,care:r.after}})),['staged','care'])
  const summary={source,parents,combined,paired,batches:parts.map(({scan,stats})=>({scan,stats})),rows}
  const dir=join(home,'reports',digest({source,parents}))
  write(dir,'summary',summary,verify)
  store(dir,'README.md',text(summary),verify)
  return {dir,combined,paired:paired.all}
}
if(import.meta.main){
  const indices=process.argv.slice(2).filter(t=>/^\d+$/.test(t)).map(Number)
  console.log(summarize(indices.length?indices:[33,34],process.argv.includes('--verify')))
}
