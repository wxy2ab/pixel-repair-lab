import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {join} from 'node:path'
import test from 'node:test'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {digest,read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed,root} from '../scripts/mistvale-evolution-jobs.mjs'
import {campaignInput} from '../scripts/mistvale-evolution-campaign-input.mjs'

const dir=join(root,'training/mistvale/evolution/reactive/league')
const summary=join(dir,'until-8.json'),config=join(dir,'config.json')
const options={skip:existsSync(summary)?false:'Missing frozen training league'}
const label=t=>t.stage+'-'+t.i
const path=(task,k)=>join(dir,'games',label(task),k+'.json.gz')
const expected='8460dff274eb0589e0bd6116926741440248a5e58a64f095476aae96729d4555'

test('The campaign retains exactly the eight checked training attempts on each unsolved map',options,t=>{
  t.mock.method(M,'v1313Turn',()=>assert.fail('Unexpected simulation'))
  const bank=campaignInput(),book=read(summary),cfg=read(config)
  assert.equal(bank.hash,expected)
  assert.equal(bank.tasks.length,20)
  assert.deepEqual(book.solved,['4-36','4-21','4-83'])
  assert.deepEqual(bank.tasks,cfg.tasks.filter(t=>!book.solved.includes(label(t))))
  for(const task of cfg.tasks.filter(t=>book.solved.includes(label(t))))
    assert.throws(()=>bank.load(task),/outside campaign/)
  let repeats=0,total=0
  for(const task of bank.tasks){
    const {row,pool,history}=bank.load(task)
    assert.equal(digest(row),task.origin)
    assert.equal(pool.previous.stage,task.stage-1)
    assert.equal(row.root.win,false)
    assert.deepEqual(history,book.games.find(g=>g.id===label(task)).history)
    assert.equal(history.length,8)
    assert.equal(new Set(history.map(t=>t.genome.join(''))).size,8)
    for(const stat of history){
      assert.ok(!stat.win&&Number.isFinite(stat.reward))
      assert.ok(!('menus' in stat)&&!('trace' in stat))
      total++
      repeats+=Number(stat.duplicate)
    }
  }
  assert.equal(total,160)
  assert.equal(repeats,17)
})

// A private import records only this reader's file accesses. All changes to
// summary and game records below stay in the fixture's in-memory overlay.
async function fixture(){
  const url=new URL('../scripts/mistvale-evolution-campaign-input.mjs?campaign-test',import.meta.url)
  const jobs=JSON.stringify(new URL('./mistvale-evolution-jobs.mjs',url).href)
  const archive=JSON.stringify(new URL('./mistvale-v13-auto-jobs.mjs',url).href)
  const storage='data:text/javascript,'+encodeURIComponent(
    'import {read as json} from '+archive+';export {digest} from '+archive+';'+
    'import {packed as unpack} from '+jobs+';export {version} from '+jobs+';'+
    'export const opened=[],files=new Map();'+
    'const get=fn=>f=>{opened.push(f);return files.has(f)?structuredClone(files.get(f)):fn(f)};'+
    'export const read=get(json),packed=get(unpack)')
  const {opened,files}=await import(storage)
  const hook=registerHooks({resolve(name,context,next){
    if(context.parentURL===url.href&&['./mistvale-evolution-jobs.mjs','./mistvale-v13-auto-jobs.mjs'].includes(name))
      return {shortCircuit:true,url:storage}
    return next(name,context)
  }})
  try{return {opened,files,...await import(url)}}finally{hook.deregister()}
}

test('A worker reads only the frozen summary and the assigned eight games and rejects tampering',options,async()=>{
  const {campaignInput:build,opened,files}=await fixture()
  assert.deepEqual(opened,[])
  const bank=build({worker:true}),task={...bank.tasks[0]}
  assert.deepEqual(opened,[config,summary])
  assert.equal(bank.hash,expected)
  bank.tasks[0].origin='changed'
  for(const patch of [{stage:String(task.stage)},{i:String(task.i)},{stage:6},{origin:'changed'}])
    assert.throws(()=>bank.load({...task,...patch}),/outside campaign/)
  const {history}=bank.load(task)
  assert.deepEqual(opened,[config,summary,...history.map((_,i)=>path(task,i+1))])
  history[0].genome[0]=-1
  assert.deepEqual(bank.load(task).history,read(summary).games.find(g=>g.id===label(task)).history)

  const book=read(summary)
  for(const k of [1,4,8]){
    const file=path(task,k),part=packed(file)
    const job={task,k,genome:part.data.genome,prev:'wrong'}
    files.set(file,{...part,hash:digest([book.key,job,part.data])})
    assert.throws(()=>bank.load(task),/Broken league prefix/)
    files.clear()
  }
  const last=path(task,8),changed=packed(last)
  changed.data.result.hp[0]++
  files.set(last,changed)
  assert.throws(()=>bank.load(task),/Broken league prefix/)
  changed.hash=digest([book.key,{task,k:8,genome:changed.data.genome,prev:history[6].link},changed.data])
  assert.throws(()=>bank.load(task),/Changed league terminal link/)
  files.clear()
  files.set(summary,{...book,until:9})
  assert.throws(()=>build({worker:true}),/Changed training league summary/)
  files.clear()
  files.set(config,{...read(config),input:'wrong'})
  assert.throws(()=>build({worker:true}),/Changed training league configuration/)
})
