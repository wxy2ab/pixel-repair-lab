import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {join} from 'node:path'
import test from 'node:test'
import {read,digest,stagePath} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {progress,traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
import {base,unresolved} from '../scripts/mistvale-evolution-residual-input.mjs'

const directory=stage=>stage===4?'expeditions/river-4-12':'deepening/river-5-4'
const river=(base,stage,i)=>join(stagePath(join(base,'river'),stage),'search',i+'.json.gz')
const previous=(base,i)=>join(base,'validation/river-5-4/games',i+'.json.gz')

test('The residual loader accepts only the two frozen numeric stages',()=>{
  for(const stage of [undefined,null,'4','5',3,4.5,6,Infinity])
    assert.throws(()=>unresolved(stage),assert.AssertionError)
})

// Exercise the real loader and branch inspector even in a checkout without
// large training archives. Substitute only its two storage imports, in a
// private module instance. No real records are ever rewritten.
async function memoryArchive(){
  const url=new URL('../scripts/mistvale-evolution-residual-input.mjs?memory',import.meta.url)
  const jobs=new URL('./mistvale-v13-auto-jobs.mjs',url)
  const storage='data:text/javascript,'+encodeURIComponent(`
    export {digest,stagePath} from ${JSON.stringify(jobs.href)}
    export const root='synthetic', files=new Map()
    export function read(path){
      if(!files.has(path))throw Error('Missing test fixture '+path)
      return structuredClone(files.get(path))
    }
    export const packed=read
  `)
  const {files}=await import(storage)
  const hook=registerHooks({resolve(name,context,next){
    if(context.parentURL===url.href&&['./mistvale-evolution-jobs.mjs','./mistvale-v13-auto-jobs.mjs'].includes(name))
      return {shortCircuit:true,url:storage}
    return next(name,context)
  }})
  try{return {...await import(url),files}}finally{hook.deregister()}
}
const archive=await memoryArchive()

// Recompute the outer digests after a semantic corruption to ensure that
// a passing content hash does not bypass branch or training-only checks.
function fixture(stage,edit=()=>{}){
  const {files,base}=archive
  files.clear()
  const dir=join(base,directory(stage)),i=7,until=stage===4?16:8
  const trace=[[0,1,{kind:'move',id:1}],[0,1,{kind:'end'}],[1,1,{kind:'end'}]]
  const root={hash:traceHash(trace),win:false,winner:1,timeout:false,reason:'expedition',
    attacks:0,turns:1,score:-.85}
  const row={i,seat:0,config:{seed:123},split:'search',trace,root}
  const move={kind:'assist',name:'debuff',round:1,at:2,choice:1,score:.5}
  const first={parent:-1,depth:0,move:null,outcome:root,cost:{actions:3},duplicate:false,
    options:[move],signals:progress({trace,outcome:root},0)}
  const suffix=[[0,1,{kind:'skill',id:3}],...trace.slice(1)]
  const outcome={...root,hash:traceHash(trace.slice(0,1).concat(suffix))}
  const child={parent:0,depth:1,move,option:{name:move.name},from:0,offset:1,
    prefix:traceHash(trace.slice(0,1)),suffix,outcome,cost:{actions:4},duplicate:false,
    options:[],signals:progress({trace:suffix,outcome},0)}
  const result={extra:{records:[first],restored:0}}
  edit({row,child,result})
  const hash=digest(row),job={i,origin:hash}
  files.set(river(base,stage,i),{row,hash})
  if(stage===5){
    job.hash=digest(result)
    files.set(previous(base,i),{result})
  }
  const config={jobs:[job],pool:{champion:{stage:0},previous:{stage:stage-1}}}
  const key=digest(config)
  files.set(join(dir,'config.json'),config)
  let link=digest([key,job])
  const recordPath=k=>join(dir,'games',String(i),k+'.json.gz')
  for(const [k,record] of [first,child].entries()){
    if(!k&&stage===5)continue
    const prev=link,restored=0,win=null
    link=digest([prev,record,restored,win])
    files.set(recordPath(k),{prev,record,restored,win,hash:link})
  }
  const game={i,attempts:1,win:false,[stage===4?'hash':'link']:link}
  const summary={key,games:[game]}
  files.set(join(dir,'until-'+until+'.json'),summary)
  return {config,summary,game,row,result,last:files.get(recordPath(1)),source:files.get(river(base,stage,i))}
}

test('A training loss is loaded from the correct prefix, while solved and unrelated jobs cannot be reused',()=>{
  for(const stage of [4,5]){
    const {game,row}=fixture(stage)
    const input=archive.unresolved(stage)
    assert.deepEqual(input.tasks,[{stage,i:7}])
    assert.deepEqual(input.load(7).row,row)
    assert.equal(input.load(7).records.length,2)
    assert.throws(()=>input.load(8),assert.AssertionError)
    game.win=true
    const solved=archive.unresolved(stage)
    assert.deepEqual(solved.tasks,[])
    assert.throws(()=>solved.load(7),assert.AssertionError)
  }
  for(const edit of [
    ({row})=>{row.split='arena'},
    ({row})=>{row.config.seed=0x80000000},
    ({row})=>{row.config.seed=0},
    ({result})=>{result.extra.win={edits:[]}}
  ]){
    fixture(5,edit)
    assert.throws(()=>archive.unresolved(5).load(7),assert.AssertionError)
  }
})

test('Source identity, validation prefix, chain links and the final commitment are independently checked',()=>{
  for(const damage of [
    a=>{a.config.pool.previous.stage++},
    a=>{a.summary.games[0].i++},
    a=>{a.source.hash='wrong'},
    a=>{a.row.config.seed++},
    a=>{a.result.extra.restored++},
    a=>{a.last.prev='other'},
    a=>{a.last.restored++},
    a=>{a.last.win=true},
    a=>{a.game.link='other'}
  ]){
    damage(fixture(5))
    assert.throws(()=>archive.unresolved(5).load(7),assert.AssertionError,String(damage))
  }
  fixture(4).game.hash='other'
  assert.throws(()=>archive.unresolved(4).load(7),assert.AssertionError)
})

test('Rehashed records cannot forge an old branch prefix, replay boundary, cost, structure or victory',()=>{
  for(const damage of [
    t=>{t.prefix=traceHash([])},
    t=>{t.suffix[0][2].id++},
    t=>{t.depth++},
    t=>{t.parent=-1},
    t=>{t.option.name='other'},
    t=>{t.from=1;t.cost.actions--},
    t=>{t.cost.actions=t.suffix.length},
    t=>{t.signals.repeat++},
    t=>{t.duplicate=true},
    t=>{t.outcome.win=true;t.outcome.winner=0}
  ]){
    fixture(4,({child})=>damage(child))
    assert.throws(()=>archive.unresolved(4).load(7),assert.AssertionError,String(damage))
  }
})

for(const [stage,until,remaining] of [[4,16,18],[5,8,26]]){
  test('River '+stage+' loads every residual map with its original search and continuation prefix',t=>{
    const dir=join(base,directory(stage)),book=join(dir,'until-'+until+'.json')
    if(!existsSync(book)||!existsSync(join(dir,'config.json')))return t.skip('Missing river training archive')
    const summary=read(book),config=read(join(dir,'config.json')),input=unresolved(stage)
    assert.equal(input.hash,digest(summary))
    const pending=summary.games.filter(g=>!g.win)
    assert.equal(pending.length,remaining)
    assert.deepEqual(input.tasks,pending.map(({i})=>({stage,i})))
    for(const {i,win} of summary.games)if(win)assert.throws(()=>input.load(i),assert.AssertionError)
    const sample=pending[0].i
    if(!existsSync(river(base,stage,sample))||
      !existsSync(join(dir,'games',String(sample),until+'.json.gz'))||
      stage===5&&!existsSync(previous(base,sample)))return t.skip('Missing compressed river training data')
    const seeds=new Set()
    for(const {i,attempts} of pending){
      const {row,records,pool}=input.load(i)
      assert.equal(row.i,i)
      assert.equal(digest(row),config.jobs.find(j=>j.i===i).origin)
      assert.deepEqual(pool,config.pool)
      seeds.add(row.config.seed)
      assert.equal(attempts,until)
      assert.equal(records.length,until+1)
      assert.deepEqual(records[0].outcome,row.root)
      assert.equal(records[0].parent,-1)
      assert.ok(records.every(t=>!t.outcome.win))
      if(stage===5){
        const old=packed(previous(base,i)).result.extra.records
        assert.equal(old.length,5)
        assert.deepEqual(records.slice(0,old.length),old)
      }else{
        const first=packed(join(dir,'games',String(i),'0.json.gz'))
        assert.deepEqual(records[0],first.record)
      }
    }
    assert.equal(seeds.size,remaining)
  })
}
