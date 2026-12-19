// Reproduce training wins from a fresh map. Neither checkpoints nor archived
// orders drive the game. Only the controlled seat's decision indices are forced.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {open,play} from './mistvale-v138-ffa.mjs'
import {M,score} from './mistvale-v13-auto-search.mjs'
import {digest,read,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {compress,environment,packed,root,version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import './mistvale-evolution-limit.mjs'

const option=p=>({name:p.name,x:p.x,action:p.plan?.cast??p.plan?.actions??null})
const evidence=['round','offset','replayFrom','prefix','naturalIndex','a','natural']
const editKey=({at,kind,choice})=>({at,kind,choice})

// Minimal edits contain {at, kind, choice}. If a search logged additional
// evidence, compare it against the live menu and command prefix at that point.
export function confirm(row,pool,edits,outcome){
  const {config,seat,rival}=row
  assert.ok(Number.isSafeInteger(config.seed)&&config.seed>0&&config.seed<0x80000000&&
    (row.split===undefined||row.split==='search'),'Expected a training map')
  assert.ok(Number.isSafeInteger(seat)&&seat>=0&&seat<config.sides&&config.races.length===config.sides)
  assert.ok(pool.champion&&(['champion','previous'].includes(rival)?pool[rival]:
    ['v1312','v1311','v1310'].includes(rival)),'Missing frozen policy')
  assert.equal(outcome.win,true,'Expected a winning continuation')
  assert.equal(outcome.winner,seat,'Wrong winner for the controlled seat')
  assert.ok(Array.isArray(edits))
  for(const [i,e] of edits.entries()){
    assert.ok(Number.isSafeInteger(e.at)&&e.at>(edits[i-1]?.at??-1),'Expected ordered unique edits')
    assert.ok(Number.isSafeInteger(e.choice)&&e.choice>=0&&typeof e.kind==='string','Invalid edit')
  }
  const game=open(config)
  try{
    const map=M.mapOf(game.view()),terrain=digest(map.tiles)
    assert.equal(terrain,row.terrain,'Changed training terrain')
    const trace=[],points=[],hash=createHash('sha256')
    let decisions=0,turns=0,attacks=0
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='previous'||rival==='champion')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      return v=>{
        const replayFrom=trace.length
        return M.v1313Turn(v,{memory,weights:pool.champion,decide(kind,plans,naturalIndex){
          const at=decisions++,e=edits[points.length]
          if(!e||at!==e.at)return naturalIndex
          assert.equal(kind,e.kind,'Wrong decision family at '+at)
          const {choice}=e
          assert.ok(plans[choice]&&plans[naturalIndex],'Unavailable option at '+at)
          assert.notEqual(choice,naturalIndex,'Redundant intervention at '+at)
          const p={at,kind,choice,round:v.round,offset:trace.length,replayFrom,
            prefix:hash.copy().digest('hex'),naturalIndex,a:option(plans[choice]),natural:option(plans[naturalIndex])}
          // Compare menus in their archived JSON form, including the
          // normalization of signed zeros and omitted optional properties.
          for(const key of evidence)if(Object.hasOwn(e,key)){
            const menu=key==='a'||key==='natural'
            assert.deepEqual(menu?digest(p[key]):p[key],menu?digest(e[key]):e[key],
              'Changed '+key+' at decision '+at)
          }
          points.push(p)
          return choice
        }})
      }
    })
    const result=play(game,players,(_,k)=>{if(k===seat)turns++},(v,k,action)=>{
      const order=[k,v.round,action]
      hash.update(JSON.stringify(order)+'\n')
      trace.push(order)
      if(k===seat&&M.v1311Strike(action))attacks++
    })
    assert.equal(points.length,edits.length,'Unreached intervention')
    assert.equal(result.winner,seat,'Replay did not win')
    const actual={win:true,timeout:result.reason==='timeout',score:score(result,seat,map.limit),turns,attacks,
      rounds:result.rounds,winner:result.winner,reason:result.reason,hp:result.hp,losses:result.losses,
      hash:hash.digest('hex')}
    assert.equal(actual.hash,outcome.hash,'Changed all-seat command hash')
    assert.deepEqual(actual,outcome,'Changed replay outcome')
    return {terrain,outcome:actual,trace,decisions,points}
  }finally{game.dispose()}
}

// A later rewind supersedes every earlier edit at or beyond that index.
// Follow the actual parent links, including rejected parents of beam wins.
export function winningEdits(row,result,mode){
  assert.ok(mode==='greedy'||mode==='beam')
  const arm=result[mode],edits=[],seen=new Set()
  let id=arm.best,limit=Infinity
  assert.ok(arm.outcome.win&&id.startsWith('trial/'))
  while(id!=='root'){
    assert.ok(!seen.has(id),'Cyclic parent chain')
    seen.add(id)
    const [,family,index]=/^(trial|main|probe)\/(\d+)$/.exec(id)??[]
    const path=family==='trial'?arm:family==='main'?row:row.probe
    const t=path?.trials[index]
    assert.ok(t,'Missing parent '+id)
    if(family==='trial')assert.ok(t.eligible,'Over-budget winning path')
    if(t.at<limit){
      limit=t.at
      if(t.choice!==t.naturalIndex){
        const edit=editKey(t)
        for(const key of evidence){
          assert.ok(Object.hasOwn(t,key),'Missing decision evidence '+key)
          edit[key]=t[key]
        }
        edits.unshift(edit)
      }
    }
    id=family==='trial'?t.parent:t.parent===-1?'root':family+'/'+t.parent
  }
  assert.deepEqual(edits.map(editKey),arm.edits,'Changed intervention chain')
  return edits
}

const tag='confirm-ceiling/',base=join(root,'training/mistvale/evolution')
const source=()=>digest([environment(),version([import.meta.url,'mistvale-parallel.mjs',
  'mistvale-v13-auto-jobs.mjs','mistvale-evolution-ceiling.mjs'])])
const archived=(dir,i)=>join(dir,'games',i+'.json.gz')
const output=(dir,{i,mode})=>join(dir,'games',i+'-'+mode+'.json.gz')

if(workerData?.startsWith?.(tag)){
  const {dir,input,key,verify}=JSON.parse(workerData.slice(tag.length))
  const manifest=read(join(dir,'config.json')),config=read(join(input,'config.json'))
  assert.equal(digest(manifest),key)
  assert.equal(digest(config),manifest.archive)
  assert.equal(source(),manifest.source,'Replay environment changed')
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const {i,mode,origin,hash}=task
    const {row}=packed(join(stagePath(join(base,'river'),4),'search',i+'.json.gz'))
    assert.equal(digest(row),origin)
    const data=packed(archived(input,i)),{result}=data
    assert.equal(data.key,manifest.archive)
    assert.equal(data.origin,origin)
    assert.equal(digest(result),hash)
    assert.equal(result.rival,row.rival)
    const replay=confirm(row,config.pool,winningEdits(row,result,mode),result[mode].outcome)
    const path=output(dir,task),record={key,task,hash:digest(replay),replay}
    if(verify||existsSync(path))assert.equal(digest(packed(path)),digest(record),'Changed '+path)
    else compress(path,record)
    return {i,mode,hash:record.hash,commands:replay.trace.length,edits:replay.points.length,
      outcome:replay.outcome.hash}
  })
}

export async function confirmCeiling({budget=12,threads=4,verify=false}={}){
  assert.ok(Number.isSafeInteger(budget)&&budget>=1&&budget<=64)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const name='river-4-'+budget,input=join(base,'ceiling',name),dir=join(base,'confirm',name)
  // The existing read-only audit verifies the source, stage, intervention
  // tree, per-arm budgets, and ordered game manifest without running search.
  assert.ok(existsSync(join(input,'summary.json')),'Ceiling archive is incomplete')
  const {ceiling}=await import('./mistvale-evolution-ceiling.mjs')
  const summary=await ceiling({budget,verify:true})
  const config=read(join(input,'config.json')),jobs=[],hashes=[]
  assert.equal(digest(config),summary.key)
  for(const {i,origin} of config.jobs){
    const {result}=packed(archived(input,i)),hash=digest(result)
    hashes.push(hash)
    for(const mode of ['greedy','beam'])if(result[mode].outcome.win)jobs.push({i,origin,hash,mode})
  }
  assert.equal(digest(hashes),summary.games)
  const greedy=summary.greedy.wins,beam=summary.beam.wins,union=new Set(jobs.map(t=>t.i)).size
  assert.equal(jobs.length,greedy+beam)
  assert.equal(union,summary.union)
  const manifest={source:source(),archive:summary.key,summary:digest(summary),jobs}
  const key=digest(manifest),unlock=verify?()=>{}:lock(dir)
  function record(file,value){
    const path=join(dir,file+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value),'Changed '+path)
    else save(path,value)
  }
  try{
    record('config',manifest)
    const check=verify||existsSync(join(dir,'summary.json'))
    const identity=tag+JSON.stringify({dir,input,key,verify:check})
    const records=jobs.length?await batch(new URL(import.meta.url),identity,jobs,null,Math.min(threads,jobs.length)):[]
    const report={complete:true,key,maps:summary.maps,greedy,beam,union,
      replays:records.length,commands:records.reduce((n,r)=>n+r.commands,0),records}
    record('summary',report)
    return report
  }finally{unlock()}
}

if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{budget:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},help:{type:'boolean'}}})
  if(v.help)console.log('node scripts/mistvale-evolution-confirm.mjs [--budget 12] [--threads 4] [--verify]')
  else{
    for(const key of ['budget','threads'])if(v[key]!==undefined)v[key]=Number(v[key])
    const {records,...summary}=await confirmCeiling(v)
    console.log(summary)
  }
}
