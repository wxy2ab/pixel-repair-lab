// Compare the actual paths after reconstructing the queue. A common
// terminal result alone does not imply the same sequence of commands.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,root} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'

const key='b98a938c21fa44c790a36b6a42c5dd92028c2db8efd11594f3ee23ae98d9676a'
const dir=join(root,'training/mistvale/evolution/pressure-reset',key)
export function suffix(a,b,offset){
  const n=Math.min(a.length,b.length)-offset-1
  let k=0
  while(k<n&&JSON.stringify(a.at(-1-k))===JSON.stringify(b.at(-1-k)))k++
  return {common:k,divert:a.slice(offset,a.length-k),reset:b.slice(offset,b.length-k)}
}
function compare(t,plan){
  const [id,job,source]=plan.jobs.find(j=>j[0]===t.id)
  const a=packed(join(trials.dir,'divert','search-3','games',t.j+'.json.gz'))
  const b=packed(join(dir,'games',id+'.json.gz'))
  assert.equal(a.link,source)
  assert.equal(a.link,digest([job,a.data]))
  assert.equal(b.link,t.link)
  assert.equal(b.link,digest([key,id,b.game]))
  for(const [g,k] of [[a.data,'divert'],[b.game,'reset']]){
    assert.equal(g.hash,t.outcomes[k].hash)
    assert.equal(g.hash,traceHash(g.trace))
  }
  const {offset}=t.trigger
  assert.deepEqual(a.data.trace.slice(0,offset),b.game.trace.slice(0,offset))
  const details=suffix(a.data.trace,b.game.trace,offset)
  const diff=Object.keys(a.data.result).filter(k=>digest(a.data.result[k])!==digest(b.game.result[k]))
  return {id,offset,diff,...details}
}

function text(snapshot,rows,summary){
  const x=snapshot.find(t=>t.id==='113-1'),t=rows.find(t=>t.id===x.id)
  const actions=a=>a.map(([,,cmd])=>cmd)
  const a=actions(x.divert),b=actions(x.reset)
  assert.equal(a.length,5)
  assert.equal(b.length,4)
  assert.deepEqual(a.slice(1,4),b.slice(1))
  assert.ok(b.slice(1).every(c=>c.kind==='bond'))
  assert.deepEqual(a[4],b[0])
  assert.deepEqual(x.diff,['commands'])
  assert.ok(!t.outcomes.control.win&&t.outcomes.divert.win&&t.outcomes.reset.win)
  const {groups:g}=summary
  const result=q=>(q.win?'胜':q.timeout?'超时':'负')+' '+q.rounds+' / '+q.losses
  return [
    '# 原地重排和换位的差别',
    '',
    '在第 3 批训练图上，选择换位后翻胜的 4 席、由胜转败的 4 席，以及经复验刷新历史纪录的 4 席，去重后共 '+summary.n+' 席。这些席位按结果挑选，只用来判断变化来源。',
    '',
    '保留原指令直至触发动作执行完毕。只重排组让相同的策略使用原记忆从最新局面重新生成后续指令。换位组同时改变移动目的地并重排行动。所有对照使用同一组地图、席位、战斗随机流和已封存的原始决策器。只重排组逐局在单线程中执行，未开启加速。',
    '',
    '| 比较组 | 原方案胜 | 只重排胜 | 换位并重排胜 |',
    '|---|---:|---:|---:|',
    ...[['wins','翻胜'],['losses','回退'],['best','刷新纪录'],['ids','去重后']].map(([k,title])=>
      '| '+title+' | '+[g[k].control,g[k].reset,g[k].divert].join(' | ')+' |'),
    '',
    '只重排与原方案有 '+summary.identicalControl+' 席的全局指令哈希完全相同。与换位组有 '+summary.identicalDivert+' 席相同。终局同胜不等于走法相同。',
    '',
    '## 图 113 的第二席',
    '',
    '第 '+t.trigger.round+' 回合，游侠 '+b[0].id+' 直接到 ('+b[0].x+', '+b[0].y+') 后只重排，也能获胜。换位组先到 ('+
      a[0].x+', '+a[0].y+')，同样对 '+b.slice(1).map(c=>c.id).join('、')+' 号单位执行三次羁绊，随后才回到原目的地。两组从此往后的 '+x.common+
      ' 条指令按席位、回合和参数全部相同。终局字段只差指令数，换位多走一步。这一例说明重新安排后续行动已经足够，无法将胜利归因于临时换位，也未单独检验三次羁绊各自的作用。',
    '',
    '## 逐席记录',
    '',
    '档案编号使用图号及从 0 开始的席位编号。每格依次为胜负、整局回合数、己方损失数。末列为只重排和换位组从结尾向前连续相同的指令数，最多追溯到触发动作之后。',
    '',
    '| 编号 | 原方案 | 只重排 | 换位并重排 | 重排同原轨迹 | 相同末尾指令 |',
    '|---|---|---|---|---|---:|',
    ...rows.map((r,i)=>'| ['+r.id+'](games/'+r.id+'.json.gz) | '+
      ['control','reset','divert'].map(k=>result(r.outcomes[k])).join(' | ')+
      ' | '+(r.same?'是':'否')+' | '+snapshot[i].common+' |'),
    '',
    '完整三组指令哈希、触发动作和当回合指令见 [rows.json](rows.json)。两条分支从触发动作到重新汇合前的全部指令见 [paths.json](paths.json)。',
    '',
    '    node scripts/mistvale-evolution-pressure-reset.mjs --verify',
    '    node scripts/mistvale-evolution-pressure-reset-paths.mjs --verify',''
  ].join('\n')
}
if(import.meta.main){
  const {values:{verify}}=parseArgs({options:{verify:{type:'boolean'}}})
  const get=k=>read(join(dir,k+'.json'))
  const plan=get('plan'),rows=get('rows'),summary=get('summary')
  assert.equal(key,digest(plan))
  assert.equal(summary.key,key)
  assert.equal(plan.group,'search-3')
  assert.equal(summary.hash,digest(rows))
  const snapshot=rows.map(t=>compare(t,plan))
  const note=text(snapshot,rows,summary)
  write(dir,'paths',snapshot,verify)
  const path=join(dir,'review.md')
  if(verify||existsSync(path))assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),note)
  else writeFileSync(path,note,{flag:'wx'})
  console.log(JSON.stringify({path,suffix:snapshot.map(t=>[t.id,t.common])}))
}
