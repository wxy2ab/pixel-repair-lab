import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,statSync,utimesSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {inventory,running} from '../scripts/mistvale-evolution-branch-inventory.mjs'

const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const task=(stage,i)=>({stage,i,origin:digest(['input',stage,i])})
function trial(i,step,win=true,accepted=true){
  const tag=[i,step]
  return {...task(4,i),id:'4-'+i,program:{base:'shared',tag},hash:digest(['trace',tag]),link:digest(['job',tag]),
    stream:0,rounds:30-step,losses:6,actions:220-step,win,accepted}
}
function setup(t){
  const root=mkdtempSync(join(tmpdir(),'mistvale-branch-inventory-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const path=name=>join(root,name+'.json')
  const read=name=>JSON.parse(readFileSync(path(name),'utf8'))
  function write(name,value){
    const file=path(name)
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,JSON.stringify(value)+'\n')
  }
  function rank(later=false){
    const games=Array.from({length:1024},(_,j)=>{
      const stage=1+Math.floor(j/128),i=j%128,win=stage!==4||i>=5
      const g={...task(stage,i),id:stage+'-'+i,win,rank:[],solvedBy:win?'base':null}
      if(!win){
        if(i<2)g.rank=[trial(i,0)]
        if(i===0||i===2){
          g.candidate=trial(i,0)
          if(i===0||later)g.confirmed=g.candidate
        }
        g.solvedBy=g.confirmed?'relay':g.rank.length?'rank':null
      }
      return g
    })
    const subtotals=(maps,active)=>({
      before:maps-(active?5:0),relay:active?(later?2:1):0,rank:active?2:0,overlap:active?1:0,
      rankOnly:active?1:0,added:active?(later?3:2):0,won:maps-(active?(later?2:3):0),
      pending:active&&!later?1:0,remaining:active?(later?2:3):0,unseenWin:active?2:0
    })
    const stages=Array.from({length:8},(_,j)=>({stage:j+1,...subtotals(128,j===3)}))
    const source={base:'adbb2995fd365c819707fb6761a8b5187678c4e261392623611af388d16e86fa',
      relay:digest(['relay',later]),rank:digest('rank'),confirmation:digest('confirmed')}
    const report={source,archives:[],stages,total:subtotals(1024,true),
      remaining:games.filter(g=>!g.solvedBy).map(g=>g.id),games}
    write('rank/inventory/latest',report)
    write('rank/inventory/history/'+digest(report),report)
    return report
  }
  const group='45',dir='branch/45/'
  const cfg={group,tasks:[2,0,1,3,4].map(i=>task(4,i)),
    source:{confirmed:digest('rank'),rank:digest('confirmed')},excluded:[]}
  cfg.initial=cfg.tasks.map(t=>[digest(['prior',t.i])])
  function generation(step,results){
    const parent=digest(read(dir+(step===1?'config':'round-'+(step-1))))
    const moves=results.map(g=>g?{program:g.program,source:step===1&&g.i>=2?'branch':'refine'}:null)
    for(const [i,g] of results.entries())if(g){
      g.prior=step===1?cfg.initial[i][0]:read(dir+'round-'+(step-1)).results[i].link
      g.improvement=g.win&&g.accepted&&moves[i].source==='refine'
    }
    const plan={step,parent,moves}
    write(dir+'plan-'+step,plan)
    for(const [i,r] of results.entries())if(r?.win&&r.accepted){
      const {stage,i:map,hash,link,rounds,losses,actions}=r
      write('branch/confirmed/'+link,{i,stage,map,hash,link,rounds,losses,actions})
    }
    const completed=results.filter(Boolean)
    write(dir+'round-'+step,{group,step,parent,plan:digest(plan),results,attempts:completed.length,
      actions:completed.reduce((s,r)=>s+r.actions,0),
      newWins:completed.filter(g=>g.win&&g.accepted&&!g.improvement).map(g=>g.id),
      improved:completed.filter(g=>g.improvement).map(g=>g.id)})
  }
  const first=[trial(2,1),trial(0,1),trial(1,1),trial(3,1,false),trial(4,1,true,false)]
  const second=[trial(2,2),null,null,null,null]
  rank()
  write(dir+'config',cfg)
  return {root,path,read,write,rank,generation,first,second,run:verify=>inventory(root,{verify})}
}

test('Only confirmed accepted wins change coverage, with separate improvement evidence',t=>{
  const {run,generation,first,second,read,rank,write,path}=setup(t)
  assert.throws(()=>run(true),/ENOENT/)
  assert.ok(!existsSync(path('branch/inventory/latest')))
  const empty=run()
  assert.deepEqual(empty.remaining,['4-2','4-3','4-4'])
  generation(1,first)
  assert.throws(()=>run(true),/Stale branch/)
  const a=run()
  assert.deepEqual(a.total,{before:1019,relay:1,rank:2,overlap:1,rankOnly:1,branch:3,
    branchOverlap:2,branchOnly:1,branchAccepted:3,branchImprovements:2,
    added:3,won:1022,pending:0,remaining:2,unseenWin:2})
  assert.equal(a.stages[3].won,126)
  assert.deepEqual(a.remaining,['4-3','4-4'])
  assert.equal(a.source.branches[0].step,1)
  const old=read('branch/inventory/latest')
  assert.equal(digest(old),a.key)
  assert.deepEqual(old.games.slice(384,389).map(g=>g.solvedBy),['relay','rank','branch',null,null])
  const files=[path('branch/inventory/latest'),path('branch/inventory/history/'+a.key)]
  for(const file of files)utimesSync(file,100,100)
  const stamps=files.map(f=>statSync(f).mtimeMs)
  write('branch/45/plan-2',{step:2})
  assert.deepEqual(run(),a)
  assert.deepEqual(run(true),a)
  assert.deepEqual(files.map(f=>statSync(f).mtimeMs),stamps)
  generation(2,second)
  const b=run()
  assert.equal(b.total.won,a.total.won)
  assert.equal(b.total.branchAccepted,4)
  assert.equal(b.total.branchImprovements,3)
  assert.deepEqual(read('branch/inventory/latest').games[386].branch.map(g=>[g.group,g.step,g.index,g.rounds]),
    [['45',1,0,29],['45',2,0,28]])
  const latest=rank(true),c=run()
  assert.equal(c.source.inventory,digest(latest))
  assert.equal(c.total.branchOnly,0)
  assert.equal(c.total.branchOverlap,3)
  assert.equal(c.total.won,a.total.won)
  assert.deepEqual(read('branch/inventory/history/'+a.key),old)
  assert.deepEqual(run(true),c)
})

test('A tampered rank ledger, proof, task order, plan or round cannot publish a snapshot',t=>{
  const {read,write,rank,run,path,generation,first}=setup(t)
  const upstream=read('rank/inventory/latest')
  write('rank/inventory/history/'+digest(upstream),{})
  assert.throws(()=>run(),/history/)
  rank()
  generation(1,first)
  const record='branch/confirmed/'+first[0].link,proof=read(record)
  rmSync(path(record))
  assert.throws(()=>run(),/ENOENT/)
  for(const patch of [{i:2},{map:0},{stage:5},{hash:digest('bad')},{losses:5},{actions:500},{extra:true}]){
    write(record,{...proof,...patch})
    assert.throws(()=>run(),/confirmation/)
  }
  write(record,proof)
  for(const [file,alter] of [
    ['config',g=>g.tasks.reverse()],['config',g=>g.tasks[0].origin='changed'],
    ['config',g=>g.source.rank=digest('other')],
    ['plan-1',g=>g.moves[0].program.base='new'],['plan-1',g=>g.parent=digest('x')],
    ['round-1',g=>g.results[1]=null],['round-1',g=>g.step=3],['round-1',g=>g.group='6'],
    ['round-1',g=>g.results[1].id='7-0'],['round-1',g=>g.results[1].stream=1],
    ['round-1',g=>g.results[0].prior=digest('unrelated')],['round-1',g=>g.newWins=[]],
    ['round-1',g=>g.results[2].origin=digest('wrong')],['round-1',g=>g.results[0].link='../unsafe'],
    ['round-1',g=>g.results[1].program.base='other'],['round-1',g=>g.parent=digest('other')]
  ]){
    const name='branch/45/'+file,x=read(name),before=structuredClone(x)
    alter(x)
    write(name,x)
    assert.throws(()=>run(),assert.AssertionError)
    write(name,before)
  }
  write('branch/45/round-3',{})
  assert.throws(()=>run(),/Incomplete branch/)
  assert.ok(!existsSync(path('branch/inventory/latest')))
})

test('Already published round chains and immutable histories cannot be silently replaced',t=>{
  const {run,generation,first,write,read,path}=setup(t)
  generation(1,first)
  const a=run(),name='branch/45/round-1',old=read(name)
  write(name,{...old,changed:true})
  assert.throws(()=>run(),/Rewritten branch/)
  rmSync(path(name))
  assert.throws(()=>run(),/Missing committed/)
  write(name,old)
  write('branch/inventory/history/'+a.key,{changed:true})
  assert.throws(()=>run(true),/history/)
  assert.throws(()=>run(),/history/)
})

test('Either trainer keeps follow mode active',t=>{
  const {root}=setup(t)
  const relay=join(root,'relay/cycles/trainer.pid'),branch=join(root,'branch/trainer.pid')
  assert.equal(running(root),false)
  mkdirSync(dirname(relay),{recursive:true})
  writeFileSync(relay,String(process.pid))
  assert.equal(running(root),true)
  writeFileSync(branch,String(process.pid))
  rmSync(relay)
  assert.equal(running(root),true)
  rmSync(branch)
  assert.equal(running(root),false)
})
