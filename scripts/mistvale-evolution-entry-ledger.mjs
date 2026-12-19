// Compact Markdown companion to the full per-attempt JSON receipts.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {select} from './mistvale-evolution-entry-retry-check.mjs'

const names={wing:'侧翼',wall:'盾墙',focus:'集火',shelter:'护主',hold:'留守',
  zone0:'首选遭遇区',zone1:'次选遭遇区',zone2:'第三遭遇区'}
function opening(w){
  if(!w)return '无机会'
  const a=w.action
  assert.ok(names[w.mode])
  const action=a.kind==='move'?'到 ('+[a.x,a.y,a.z??0].join(',')+')':
    a.kind==='attack'?'攻击 #'+a.target:a.order==='ward'?'护盾':a.kind
  return '第 '+w.round+' 回合 '+names[w.mode]+' #'+a.id+' '+action
}
function result(r){
  return (r.win?'胜':r.timeout?'超时':'负')+' '+r.rounds+' / '+r.losses
}
function branch(k,t){
  return k===2&&!t.second?'等候落空':['原局','立即','延后'][k]
}
export function category({results:r}){
  if(r.shared.win)return '原局已胜'
  return r.immediate.win?r.later.win?'两种时机都翻胜':'仅立即翻胜':
    r.later.win?'仅延后翻胜':'三局都未胜'
}
export function ledger(verify=false){
  const {folder,sets,id}=select(true)
  const {hash,id:key}=read(join(folder,'summary.json')),rows=read(join(folder,'rows.json'))
  assert.equal(id,key)
  assert.equal(hash,digest(rows))
  const probes=sets.flatMap(t=>t.rows)
  assert.equal(rows.length,probes.length)
  const sections=new Map(['仅延后翻胜','仅立即翻胜','两种时机都翻胜','原局已胜','三局都未胜'].map(k=>[k,[]]))
  for(const [j,t] of rows.entries()){
    const {seat,i,results:r,pick,players}=t,p=probes[j]
    assert.deepEqual([p.seat,p.i,p.key,p.outcome.hash],[seat,i,t.terrain,r.shared.hash])
    const run=(w,x)=>opening(w)+' · '+result(x)
    const line=['图 '+i+'，'+players+' 人席 '+seat,result(r.shared),run(p.first,r.immediate),
      run(p.second,r.later),branch(pick.entry,p),branch(pick.retry,p)]
    sections.get(category(t)).push('| '+line.join(' | ')+' |')
  }
  const lines=['# 同一对局换个时机，结局如何','',
    '共 '+rows.length+' 席。地图和席位沿用引擎编号，席位从 0 起算。每行在同一初始局面下比较三条独立走完的轨迹。胜负后依次给出全局结束回合和本方战损。','',
    '两种配合各列第一条干预指令。# 后是单位编号，坐标依次为横、纵、层。没有合法机会时沿用原局。实战列只看当时信息选一次。复盘列在原局结束后选一次重试，已胜时仍可尝试改善，保留较好结果。','',
    '[完整指标](summary.json) · [各局记录](rows.json) · [事先选定的分支](picks.json)','']
  for(const [title,parts] of sections){
    lines.push('## '+title+'（'+parts.length+' 席）','',
      '| 对局 | 原局 | 立即配合 | 延后配合 | 实战选择 | 复盘重试 |',
      '| --- | --- | --- | --- | --- | --- |',...parts,'')
  }
  const path=join(folder,'对局比较.md'),body=lines.join('\n')
  if(verify||existsSync(path))assert.equal(readFileSync(path,'utf8'),body)
  else writeFileSync(path,body,{flag:'wx'})
  console.log(path)
}
if(import.meta.main)ledger(process.argv.includes('--verify'))
