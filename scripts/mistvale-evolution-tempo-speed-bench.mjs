// One process, one simulation at a time. No dev, final, or online training.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read,fingerprint} from './mistvale-v13-auto-jobs.mjs'
import {packed,root,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {rally} from './mistvale-evolution-compass-muster.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {trainingBoards} from './mistvale-evolution-routing-boards.mjs'
import {proofOf,setup,inspect,playOne} from './mistvale-evolution-beacon-transfer.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {forkPair} from './mistvale-evolution-tempo-speed.mjs'

const home=join(root,'training/mistvale/evolution/tempo-speed')
const revision=version([import.meta.url,...['tempo-speed','beacon-transfer','beacon-orders','reactive-union',
  'known-forts','rank-cache','runtime'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const samples=['432-1','435-0','292-0','437-1'],warm='432-0'
const methods=['direct','fork']
const name=({job:t})=>t.i+'-'+t.seat

export function differences({base,trial},seat){
  const a=base.trace,b=trial.trace
  for(const m of [base,trial])assert.equal(m.hash,traceHash(m.trace))
  let n=0
  while(n<a.length&&n<b.length&&JSON.stringify(a[n])===JSON.stringify(b[n]))n++
  const same=n===a.length&&n===b.length
  if(!same){
    assert.ok(a[n]&&b[n],'Unexpected strict prefix')
    assert.deepEqual(a[n].slice(0,2),b[n].slice(0,2))
    assert.equal(a[n][0],seat)
  }
  const round=same?null:a[n][1]
  let j=n
  if(!same)while(j&&a[j-1][0]===seat&&a[j-1][1]===round)j--
  return {offset:same?null:n,round,used:same?null:n-j,sharedCommands:n,
    rivalCommands:a.slice(0,n).filter(t=>t[0]!==seat).length}
}
function archive(){
  const db=setup(),dir=db.dir
  assert.equal(digest(read(join(dir,'plan.json'))),db.key)
  const seal=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.equal(seal.key,db.key)
  assert.equal(seal.hash,digest(rows))
  assert.equal(rows.length,db.tasks.length)
  const boards=new Map()
  const fixtures=[warm,...samples].map(id=>{
    const index=db.tasks.findIndex(t=>name(t)===id),t=db.tasks[index]
    const {job}=t,{i,seat,players}=job
    if(!boards.has(job.index))boards.set(job.index,trainingBoards(job.index,{worker:true}))
    const proof=proofOf(boards.get(job.index),job),old=packed(t.file)
    assert.equal(job.proof,digest(proof))
    assert.equal(digest(inspect(t,old)),digest(rows[index]))
    const {base,trial,link}=old
    const mark={id,i,seat,players,block:job.index,fog:proof.row.config.fog,terrain:job.terrain,
      proof:job.proof,link,hashes:[base.hash,trial.hash],commands:[base.trace.length,trial.trace.length],
      events:[base.events.length,trial.events.length],moves:trial.moves.length,
      remnants:[base.result.remnantTurns,trial.result.remnantTurns],...differences(old,seat)}
    return {t,proof,old,mark}
  })
  const plan={revision,engine:fingerprint(),source:db.key,seal:digest(seal),warm,samples,guard:false,
    arms:['staged','rally'],version:1,cycles:2,fixtures:fixtures.map(f=>f.mark)}
  return {fixtures,plan}
}
function one(M,f,weights,method){
  if(method==='direct')return {
    base:playOne(M,f.proof,weights,'staged'),
    trial:playOne(M,f.proof,weights,'rally')
  }
  const {intent,policy}=weights
  return forkPair(M,f.proof,policy,[ctx=>staged(M,ctx,intent,'both'),
    (ctx,move)=>rally(M,ctx,intent,move)],{guard:false})
}
function validate(f,{base,trial,audit},method){
  assert.equal(digest([f.t.key,base,trial]),f.old.link)
  // JSON is the original storage format. Match individual ordered
  // commands, notifications, adjustments and every terminal field.
  for(const [arm,data] of Object.entries({base,trial})){
    assert.deepEqual(JSON.parse(JSON.stringify(data)),f.old[arm])
    assert.equal(traceHash(data.trace),data.hash)
  }
  if(method==='fork'){
    const {mirroredChoices,...prefix}=audit
    assert.ok(Number.isSafeInteger(mirroredChoices)&&mirroredChoices>=0)
    assert.deepEqual(prefix,differences(f.old,f.t.job.seat))
  }
}
function schedule(){
  return samples.flatMap((id,j)=>[0,1].flatMap(pass=>
    ((j+pass)%2?methods.toReversed():methods).map(method=>({id,pass,method}))))
}
const add=(a,b)=>a+b
export function totals(times){
  assert.deepEqual(times.map(({id,pass,method})=>({id,pass,method})),schedule())
  for(const t of times){
    for(const k of ['cpuMs','wallMs'])assert.ok(Number.isFinite(t[k])&&t[k]>0)
    assert.ok(t.method==='direct'?t.mirrored===null:Number.isSafeInteger(t.mirrored)&&t.mirrored>=0)
  }
  const by=id=>{
    const a=times.filter(t=>id==='all'||t.id===id)
    if(id!=='all')assert.equal(new Set(a.filter(t=>t.method==='fork').map(t=>t.mirrored)).size,1)
    const summary=k=>{
      const [direct,fork]=methods.map(method=>a.filter(t=>t.method===method).map(t=>t[k]).reduce(add,0))
      return {direct,fork,savedPercent:100*(direct-fork)/direct,speedup:direct/fork}
    }
    return {id,cpuMs:summary('cpuMs'),wallMs:summary('wallMs')}
  }
  return [...samples,'all'].map(by)
}
function report({plan,times,summary,mode}){
  const out=['# 同一父局的双策略分叉计时','',
    '训练档案 beacon-transfer，'+plan.source+'。两种实战跑法都使用 '+mode+'，单线程。样例按轨迹长度、人数和分歧位置挑选，包含回合中途分叉与无改招后失去领主的情形。不能据此推算整个训练集的提速。','',
    '图与零起席位 | 人数 | 分歧轮 / 该轮已走 | 两臂指令 | 同前缀 / 其中敌方 | 同步菜单 | 独立两局秒 | 分叉两局秒 | 墙钟节省 | 进程 CPU 节省',
    '---|---:|---:|---:|---:|---:|---:|---:|---:|---:']
  const pct=x=>x.toFixed(1)+'%',seconds=x=>(x/1000).toFixed(3)
  for(const {id,cpuMs,wallMs} of summary){
    const f=plan.fixtures.find(t=>t.id===id)
    const cols=f?[id,f.players,f.round===null?'无':f.round+' / '+f.used,f.commands.join(' / '),
      f.sharedCommands+' / '+f.rivalCommands,times.find(t=>t.id===id&&t.method==='fork').mirrored]:
      ['合计','—','—','—','—','—']
    out.push([...cols,seconds(wallMs.direct),seconds(wallMs.fork),pct(wallMs.savedPercent),pct(cpuMs.savedPercent)].join(' | '))
  }
  out.push('','每一行累计两次计时，交替先后。预热 '+warm+' 不计。计时包含创建对局、规划、分叉、执行、完整轨迹与哈希，排除读取归档、前置校验和跑后比较。进程 CPU 包含运行时后台工作，短时结果会受负载和垃圾回收影响。','',
    '两臂均须与同一旧归档的每条指令、事件、集结记录、初始战斗随机流和全部终局字段一致。两边各自保留正在执行的己方控制器和队列。敌方用统一 Shared，仅在相同前缀中共用规划。两套选择器同步接收所有菜单，首次不同指令执行前复制每个空闲对手的记忆、棋局、私有仓库、迷雾和随机流。第二支接着执行已经选出的指令，沿用原回合的队列与指令上限。','',
    '只支持单席替换、固定对手、同步且私有的候选控制器。存盘的旧棋局快照不含选择器和未完成队列，不能直接冷启动为分支。若很早分歧，收益小，复制、校验和双控制器开销可能使其变慢。旧档案没有统一的 order 复核，故本次两种跑法均按当时协议执行。新接入默认启用双方同一 checked 复核，需与同口径原生局再次核验。','',
    '## 复核','',
    '    node scripts/mistvale-evolution-tempo-speed-bench.mjs --verify',
    '    node scripts/mistvale-evolution-tempo-speed-bench.mjs --repeat',
    '    node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-tempo-speed-bench.mjs','',
    '依次为只核对归档和计时汇总、原生环境重新执行分叉并逐条对旧档、重新计时并新增一份独立记录。只读复核不能重新证明历史计时值。','')
  return out.join('\n')
}
function store(value,verify){
  const key=digest(value),dir=join(home,key),file=join(dir,'summary.json'),doc=join(dir,'说明.md')
  if(!verify){
    mkdirSync(dir,{recursive:true})
    if(!existsSync(file))writeFileSync(file,JSON.stringify(value)+'\n',{flag:'wx'})
    if(!existsSync(doc))writeFileSync(doc,report(value),{flag:'wx'})
  }
  assert.deepEqual(read(file),value)
  assert.equal(readFileSync(doc,'utf8'),report(value))
  return dir
}
export function run({verify=false,repeat=false}={}){
  assert.ok(!verify||!repeat)
  const {fixtures,plan}=archive()
  if(verify){
    const dirs=readdirSync(home).filter(k=>/^[0-9a-f]{64}$/.test(k))
    assert.ok(dirs.length)
    for(const key of dirs){
      const value=read(join(home,key,'summary.json'))
      assert.equal(digest(value),key)
      assert.deepEqual(value.plan,plan)
      assert.deepEqual(value.summary,totals(value.times))
      console.log('verified',store(value,true))
    }
    return
  }
  const fast=/mistvale-v13-fast/.test([...process.execArgv,process.env.NODE_OPTIONS].join(' '))
  assert.equal(fast,!repeat,'Benchmark uses --import ./scripts/mistvale-v13-fast.mjs. Repeat uses native engine.')
  const M=runtime(),weights={policy:core().shared,intent:frozen().model.x}
  const undo=installKnownForts(M),cache=repeat?null:installRankCache(M)
  try{
    if(repeat){
      for(const f of fixtures){
        validate(f,one(M,f,weights,'fork'),'fork')
        console.log('native fork matched',f.mark.id)
      }
      return
    }
    for(const m of methods)validate(fixtures[0],one(M,fixtures[0],weights,m),m)
    const times=[]
    for(const t of schedule()){
      const f=fixtures.find(f=>f.mark.id===t.id)
      cache.clear()
      const start=performance.now(),cpu=process.cpuUsage()
      const data=one(M,f,weights,t.method)
      const {user,system}=process.cpuUsage(cpu),wallMs=performance.now()-start
      validate(f,data,t.method)
      const item={...t,cpuMs:(user+system)/1000,wallMs,mirrored:data.audit?.mirroredChoices??null}
      console.log(item.id,item.method,item.cpuMs,wallMs.toFixed(2))
      times.push(item)
    }
    const summary=totals(times)
    const dir=store({plan,node:process.version,mode:'v13-fast + rank cache',times,summary},false)
    console.log(dir,summary.at(-1))
  }finally{cache?.uninstall();undo()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
