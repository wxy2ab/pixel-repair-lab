import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,utimesSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {union} from '../scripts/mistvale-evolution-rank-union.mjs'

const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const task=(stage,i)=>({id:stage+'-'+i,stage,i,origin:digest([stage,i])})
function game(i,arm,tag){
  return {...task(7,i),arm,hash:digest([tag,'trace']),link:digest([i,tag,'link']),
    rounds:36,losses:27,actions:365,program:{base:'shared',tag}}
}
function reference({link,hash,rounds,losses,program}){
  return {link,hash,rounds,losses,program}
}

// All input and output files are constructed under a new temporary root.
function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'mistvale-rank-union-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const path=name=>join(root,name+'.json')
  function write(name,content){
    const file=path(name)
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,JSON.stringify(content)+'\n')
  }
  const read=name=>JSON.parse(readFileSync(path(name),'utf8'))
  const base={games:Array.from({length:1024},(_,j)=>{
    const stage=1+Math.floor(j/128),i=j%128,win=stage!==7||i>=5
    return {...task(stage,i),win,source:win?'root':null,hash:win?digest(j):null,overBudget:false}
  })}
  const pin=digest(base)
  write('relay/inventory/base',base)
  function relay(next=false,mutate=()=>{}){
    const games=structuredClone(base.games)
    for(let i=0;i<5;i++){
      const g=games[768+i]
      Object.assign(g,{group:'7',attempts:4,unique:3})
      if([0,1,3].includes(i))g.candidate=reference(game(i,'ranked',i))
      if(i===0||next&&g.candidate)g.confirmed=g.candidate
    }
    const stages=Array.from({length:8},(_,j)=>{
      const stage=j+1,before=stage===7?123:128,added=stage===7?(next?3:1):0
      const pending=stage===7&&!next?2:0,won=before+added,remaining=128-won
      return {stage,before,added,won,pending,remaining,unseenWin:remaining-pending}
    })
    const total={before:1019,added:next?3:1,won:next?1022:1020,pending:next?0:2,remaining:next?2:4,unseenWin:2}
    const archives=[{group:'7',step:next?5:4,key:digest(next),verified:total.added,discovered:3}]
    const remaining=games.filter(g=>!g.win&&!g.confirmed).map(g=>g.id)
    const report={source:pin,archives,total,stages,remaining,games}
    mutate(report)
    write('relay/inventory/latest',report)
    write('relay/inventory/history/'+digest(report),report)
    return report
  }
  const proofs=[game(0,'ranked',0),game(1,'guided',1),game(2,'ranked',4),game(2,'random',2)]
  const experiment={rows:[0,1,2].map(i=>{
    const row=task(7,i)
    for(const arm of ['ranked','random','guided']){
      const winner=proofs.find(t=>t.i===i&&t.arm===arm)
      const {hash,link,program,rounds,losses,actions}=winner??game(i,arm,arm)
      row[arm]=[{stage:7,i,stream:0,win:!!winner,hash,link,program,rounds,losses,actions}]
    }
    if(i===0)row.guided=row.ranked
    return row
  })}
  function rank(games=proofs){
    write('rank/summary',experiment)
    write('rank/confirmed/summary',{source:digest(experiment),games})
    for(const item of games)write('rank/confirmed/games/'+item.link,item)
  }
  relay()
  rank()
  return {root,run:verify=>union(root,pin,{verify}),read,write,path,relay,rank,proofs}
}

test('A map with several proofs remains a single success as relay catches up',t=>{
  const {root,run,read,path,relay,proofs}=fixture(t)
  const a=run()
  assert.deepEqual(a.total,{before:1019,relay:1,rank:3,overlap:1,rankOnly:2,added:3,
    won:1022,pending:1,remaining:2,unseenWin:1})
  assert.deepEqual(a.remaining,['7-3','7-4'])
  const old=read('rank/inventory/latest')
  assert.equal(digest(old),a.key)
  assert.deepEqual(old.games[770].rank,proofs.slice(2))
  assert.deepEqual(old.games.slice(768,773).map(g=>g.solvedBy),['relay','rank','rank',null,null])
  assert.equal(old.games[769].win,false)
  assert.deepEqual(old.games[769].candidate,reference(proofs[1]))
  const files=[path('rank/inventory/latest'),path('rank/inventory/history/'+a.key)]
  for(const f of files)utimesSync(f,100,100)
  const stamps=files.map(f=>statSync(f).mtimeMs)
  assert.deepEqual(run(),a)
  assert.deepEqual(run(true),a)
  assert.deepEqual(files.map(f=>statSync(f).mtimeMs),stamps)
  const next=relay(true)
  assert.throws(()=>run(true),/Stale rank inventory/)
  assert.equal(digest(read('rank/inventory/latest')),a.key)
  const b=run()
  assert.notEqual(a.key,b.key)
  assert.equal(b.source.relay,digest(next))
  assert.deepEqual(b.remaining,['7-4'])
  assert.equal(b.total.overlap,2)
  assert.equal(b.total.rankOnly,1)
  assert.equal(b.total.won,1023)
  assert.equal(b.stages[6].won,127)
  assert.deepEqual(read('rank/inventory/history/'+a.key),old)
  assert.equal(readdirSync(join(root,'rank/inventory/history')).length,2)
  assert.deepEqual(run(true),b)
  relay()
  assert.throws(()=>run(),/discard/)
})

test('Integrity checks reject a missing or altered proof, a foreign source and duplicate links',t=>{
  const {root,run,read,write,path,rank,proofs}=fixture(t)
  assert.throws(()=>run(true),/ENOENT/)
  const file='rank/confirmed/games/'+proofs[0].link
  rmSync(path(file))
  assert.throws(()=>run(),/ENOENT/)
  write(file,{...proofs[0],actions:1})
  assert.throws(()=>run(),/Mismatched proof/)
  rank()
  write('rank/summary',{changed:true})
  assert.throws(()=>run(),/ranking experiment/)
  rank([...proofs,proofs[0]])
  assert.throws(()=>run(),/repeated rank proof/)
  rank(proofs.slice(1))
  assert.throws(()=>run(),/Missing or repeated/)
  for(const change of [{origin:digest('bad')},{stage:1},{i:3},{arm:'dev'},{...task(7,5)},
    {actions:0},{hash:digest('wrong commands')}]){
    rank([{...proofs[0],...change},...proofs.slice(1)])
    assert.throws(()=>run(),assert.AssertionError)
  }
  rank()
  const study=read('rank/summary')
  study.rows[0].ranked[0].link='../bad'
  write('rank/summary',study)
  write('rank/confirmed/summary',{source:digest(study),games:proofs})
  assert.throws(()=>run(),/SHA-256/)
  assert.equal(existsSync(join(root,'rank/inventory')),false)
})

test('Relay snapshots must match their history, frozen status, counts and assignments',t=>{
  const {run,write,relay,read}=fixture(t)
  const original=relay()
  write('relay/inventory/history/'+digest(original),{})
  assert.throws(()=>run(),/Mismatched inventory history/)
  for(const alter of [s=>s.games[768].origin=digest('unrelated'),s=>s.total.won++,
    s=>s.remaining.pop(),s=>s.archives[0].verified--,s=>s.games[768].group='6',
    s=>s.games[1].win=false,s=>s.source=digest('foreign')]){
    relay(false,alter)
    assert.throws(()=>run(),assert.AssertionError)
  }
  relay()
  const report=run()
  write('rank/inventory/history/'+report.key,{changed:true})
  assert.throws(()=>run(),/Mismatched inventory history/)
  assert.throws(()=>run(true),/Mismatched inventory history/)
  assert.deepEqual(read('rank/inventory/history/'+report.key),{changed:true})
})

test('Two verified wins on one map are two proofs but count only once',t=>{
  const {run,relay,write}=fixture(t)
  const old={...game(0,'ranked','old'),rounds:40,win:true}
  const last={...game(0,'ranked',0),win:true}
  const future={...game(0,'ranked','new'),rounds:30,win:true}
  const round={games:[{id:'7-0',history:[old,{...old,rounds:42},last,future]}]}
  write('relay/focus/7/round-4',round)
  for(const {link,hash,rounds,losses,actions} of [old,last,future])
    write('relay/confirmed/games/'+link,{stage:7,map:0,i:0,link,hash,rounds,losses,actions})
  const update=verified=>relay(false,s=>Object.assign(s.archives[0],{key:digest(round),verified}))
  update(2)
  assert.equal(run().total.relay,1)
  update(3)
  assert.throws(()=>run(),assert.AssertionError)
})
