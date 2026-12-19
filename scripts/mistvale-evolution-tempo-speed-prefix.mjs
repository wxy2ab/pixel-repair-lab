// Count the exact overlap on the entire *training* book without a new game.
// A saved opponent command is not a unit of elapsed time.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {setup,inspect} from './mistvale-evolution-beacon-transfer.mjs'
import {differences} from './mistvale-evolution-tempo-speed-bench.mjs'

export function profile(rows){
  const pair=k=>rows.reduce((n,x)=>n+k(x),0)
  const commands=pair(r=>r.total)
  assert.ok(commands>0)
  const common=pair(r=>r.sharedCommands)
  const rival=pair(r=>r.rivalCommands)
  assert.ok(rival<=common&&2*common<=commands)
  return {pairs:rows.length,equal:pair(r=>+(r.offset===null)),midturn:pair(r=>+(r.used>0)),commands,
    common,rival,avoidedExecution:common/commands,avoidedOpponentOrders:rival/commands}
}
function explain({source,groups}){
  const pct=n=>(100*n).toFixed(1)+'%'
  const lines=['# 训练对局能共享多少前缀','',
    '完整训练档案 beacon-transfer 的 54 对双臂轨迹，来源 '+source+'。每图轮换所有席位。只读核对指令、事件、档案关联与摘要，未启动新实战。','',
    '人数 | 对局对数 | 指令完全相同 | 轮中分歧 | 两臂总指令 | 可少执行 | 其中对手 | 少执行占比 | 对手占双臂',
    '---|---:|---:|---:|---:|---:|---:|---:|---:']
  for(const [size,r] of Object.entries(groups))lines.push([size==='all'?'全部':size,r.pairs,r.equal,
    r.midturn,r.commands,r.common,r.rival,pct(r.avoidedExecution),pct(r.avoidedOpponentOrders)].join(' | '))
  lines.push('','轮中分歧指该回合已走至少一条相同指令后才改招。可少执行为每对轨迹的最长相同前缀长度之和，分母为两个分支的总指令数。前缀中双方共用一份引擎状态，己方仍运行两套决策。对手仅做一次规划，但两套选择器均须更新。','',
    '廉价的结束回合和昂贵的进攻规划都算一条，所以这两个比例只度量重复指令量。不要把它们当成节省时间的百分比。','',
    '    node scripts/mistvale-evolution-tempo-speed-prefix.mjs --verify','')
  return lines.join('\n')
}
export function run({verify=false}={}){
  const {key,plan,dir,tasks}=setup(),seal=read(join(dir,'summary.json')),original=read(join(dir,'rows.json'))
  assert.equal(plan.split,'search')
  assert.equal(digest(read(join(dir,'plan.json'))),key)
  assert.equal(seal.key,key)
  assert.equal(seal.hash,digest(original))
  assert.equal(tasks.length,54)
  assert.equal(original.length,tasks.length)
  const rows=tasks.map((t,j)=>{
    const {i,seat,players}=t.job,record=packed(t.file)
    assert.equal(digest(inspect(t,record)),digest(original[j]))
    return {i,seat,players,link:record.link,total:record.base.trace.length+record.trial.trace.length,
      ...differences(record,seat)}
  })
  const groups=Object.fromEntries([2,3,4,'all'].map(n=>[n,profile(rows.filter(r=>n==='all'||r.players===n))]))
  const data={revision:version([import.meta.url,'mistvale-evolution-tempo-speed-bench.mjs']),
    source:key,summary:digest(seal),groups,rows}
  const folder=join(root,'training/mistvale/evolution/tempo-speed/prefix',digest(data))
  if(!verify)mkdirSync(folder,{recursive:true})
  for(const [file,text] of [['summary.json',JSON.stringify(data)+'\n'],['说明.md',explain(data)]]){
    const path=join(folder,file)
    if(!verify&&!existsSync(path))writeFileSync(path,text,{flag:'wx'})
    assert.equal(readFileSync(path,'utf8'),text)
  }
  console.log(folder,groups)
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values)
