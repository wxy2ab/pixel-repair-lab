// One reproducible entry point for new training batches, scheduled
// reactions to stalls, and the ledger of winning and pending executions.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,get} from './mistvale-evolution-cairn-arena.mjs'
import {block} from './mistvale-evolution-cairn-blend.mjs'
import {evolve} from './mistvale-evolution-cairn-roll.mjs'
import {retryBlock} from './mistvale-evolution-cairn-retry.mjs'
import {improves} from './mistvale-evolution-cairn-rank.mjs'

const revision=version([import.meta.url])
const count=(xs,f)=>xs.reduce((n,t)=>n+Number(f(t)),0)
export function merge(r,trials=[]){
  const choices=Object.entries(r.results).map(([arm,result])=>({arm,link:r.links[arm],result}))
  const before=choices.some(t=>t.result.win)
  for(const {arm,result,link} of trials)choices.push({arm:'retry/'+arm,result,link})
  const byHash=new Map()
  for(const c of choices){
    const old=byHash.get(c.result.hash)
    if(old)assert.deepEqual(old.result,c.result)
    else byHash.set(c.result.hash,c)
  }
  const paths=[...byHash.values()]
  const wins=paths.filter(t=>t.result.win)
  // A faster win with higher casualties may be useful but cannot
  // overwrite a winning incumbent. Keep both on the Pareto frontier.
  const frontier=wins.filter(t=>!wins.some(x=>improves(t.result,x.result)))
  const better=wins.filter(t=>improves(r.results.base,t.result))
  const pool=r.results.base.win&&!better.length?[choices[0]]:better
  const best=pool.sort((a,b)=>a.result.rounds-b.result.rounds||a.result.losses-b.result.losses)[0]
  assert.equal(!!best,wins.length>0)
  return {i:r.i,index:r.index,players:r.players,seat:r.seat,fog:r.fog,richness:r.richness,
    before,base:r.results.base,attempts:choices.length-1,distinct:paths.length-1,refined:r.results.base.win&&better.length>0,
    best:best??null,frontier,choices}
}
const names={base:'原局',raider:'提前突袭',watch:'确认后突袭',brace:'加强护将',keep:'守城鼓舞',mix:'突袭加护将',
  hold:'突袭加鼓舞',relay:'交接护卫',wait:'见敌再攻',scout:'先侦察',return:'先回城',split:'重建后分路',
  combined:'交接并重建',patient:'见敌再攻并回城'}
const csv=rows=>'\ufeff'+rows.map(t=>t.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
export function files(rows){
  const details=[['批次','地图','人数','席位','迷雾','阶段','走法','获胜','超时','回合','损兵','同席首次轨迹','指令摘要','证据']]
  const seats=[['批次','地图','人数','席位','原胜','初搜有解','补搜后有解','胜局改进','追加局数','新增轨迹','保留方案','回合','损兵','证据']]
  for(const t of rows){
    const {i,index,seat,players,choices,best}=t,ids=[index,i,players,seat],seen=new Set()
    for(const {arm,result:r,link} of choices){
      details.push([...ids,t.fog,arm.includes('/')?'诊断补搜':arm==='base'?'原局':'首轮',names[arm.split('/').at(-1)],
        +r.win,+r.timeout,r.rounds,r.losses,+!seen.has(r.hash),r.hash,link])
      seen.add(r.hash)
    }
    seats.push([...ids,+t.base.win,+t.before,+!!best,+t.refined,t.attempts,t.distinct,best?names[best.arm.split('/').at(-1)]:'待解',
      best?.result.rounds,best?.result.losses,best?.link])
  }
  return {'逐局.csv':csv(details),'逐席.csv':csv(seats)}
}
export function totals(rows){
  return {seats:rows.length,base:count(rows,t=>t.base.win),initial:count(rows,t=>t.before),solved:count(rows,t=>!!t.best),
    refined:count(rows,t=>t.refined),attempts:count(rows,t=>t.attempts),different:count(rows,t=>t.distinct),
    pending:count(rows,t=>!t.best)}
}
// Reference blocks are complete before the next empirically chosen order
// is scored. No development results enter the policy or the retry sampler.
export async function cycle(last,{run=false,verify=false}={}){
  assert.ok(Number.isInteger(last)&&last>=69&&last<=129&&(last-69)%6===0&&!(run&&verify))
  const rows=[],parents=[],stages=[]
  let dir
  for(let through=69;through<=last;through+=6){
    if(run)await block(through-5,through)
    const trained=await evolve(through,{verify,inspect:true})
    const source=get(trained.dir,'plan').parents.at(-1).key
    const retry=await retryBlock(through,verify)
    const rd=join(home,'retry',retry.key),games=get(rd,'games')
    assert.equal(digest(games),retry.summary.links)
    const batch=get(join(home,'series',source),'rows').map(r=>{
      const j=retry.rows.findIndex(t=>t.i===r.i&&t.seat===r.seat)
      const extras=games.filter(t=>t.idx===j)
      assert.equal(extras.length,j<0?0:7)
      const entry=merge(r,extras)
      if(j>=0)assert.equal(!!entry.best&&!entry.before,retry.rows[j].novel)
      return entry
    })
    parents.push({through,source,training:trained.key,retry:retry.key})
    rows.push(...batch)
    const stage={through,...totals(batch),targeted:retry.rows.length}
    stages.push(stage)
    const plan={revision,parents:parents.slice(),split:'search'},key=digest(plan)
    dir=join(home,'cycle',key)
    const pending=rows.filter(t=>!t.best).map(({index,i,seat,players,fog,choices})=>({index,i,seat,players,fog,
      attempts:choices.map(t=>({arm:t.arm,link:t.link}))}))
    const output=files(rows)
    const summary={key,through,hash:digest(rows),totals:totals(rows),byPlayers:Object.fromEntries([2,3,4].map(n=>[n,totals(rows.filter(t=>t.players===n))])),
      files:Object.fromEntries(Object.entries(output).map(([k,v])=>[k,digest(v)])),stages:stages.slice(),forward:trained.summary.forward}
    for(const [k,v] of Object.entries({plan,rows,pending,chooser:trained.chooser,summary}))write(dir,k,v,verify)
    for(const [k,v] of Object.entries(output)){
      const path=join(dir,k)
      if(verify||existsSync(path))assert.equal(digest(readFileSync(path,'utf8')),digest(v))
      else writeFileSync(path,v,{flag:'wx'})
    }
    console.log(JSON.stringify({through,key,stage,total:summary.totals}))
  }
  return dir
}
if(import.meta.main)await cycle(Number(process.argv[2]),{run:process.argv.includes('--run'),verify:process.argv.includes('--verify')})
