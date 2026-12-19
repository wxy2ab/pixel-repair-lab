import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,path,verified} from './mistvale-evolution-cairn-arena.mjs'
import {home} from './mistvale-evolution-tideline-base.mjs'
import {table} from './mistvale-evolution-toll-archive.mjs'

const rescue='a90d83a848e1ffad1c669a7fecb916a1d7dfb630c43215a4a3b9eed02353d3c4'
const hit='c1da43f125a0a9c8c4b3c144cf6345151b3350af592e634e021991b49dc41132'
const pivot='3753fde612ba24aefb013cb87a2b54dd764bea3fc6861b8b1dda582f4f21b6a5'
const fifth='3f6d295fa2a25dda8c0b1546b030985e80f2d4ff0877edf07d4f531bda120978'
const root=join(home,'..')
const id=t=>t.i+'/'+t.seat
const count=(xs,f)=>xs.filter(f).length
export function book(hold,verify=false){
  assert.match(hold,/^[0-9a-f]{64}$/)
  const bind=(folder,key)=>{
    const dir=join(root,folder,key),p=get(dir,'plan')
    assert.equal(digest(p),key)
    assert.equal(p.split,'search')
    return {p,dir,key}
  }
  function read(source,sub='',field='hash'){
    const dir=join(source.dir,sub),rows=get(dir,'rows')
    assert.equal(digest(rows),get(dir,'summary')[field])
    return rows
  }
  const res=bind('estuary/rescue',rescue),open=bind('estuary/bootstrap',res.p.origin)
  const folds=get(open.dir,'folds')
  assert.equal(digest(folds),get(open.dir,'summary').hash)
  const ledger=folds.flatMap(t=>t.rows).map(({i,seat,index,players,fog,results})=>({i,seat,index,players,fog,results,won:[]}))
  assert.deepEqual([ledger.length,new Set(ledger.map(id)).size],[540,540])
  const ref=new Map(ledger.map(t=>[id(t),t])),sourcesByGame=new Map()
  for(const [key,hash] of open.p.inputs){
    const src=bind('estuary/series',key)
    assert.equal(hash,get(src.dir,'summary').hash)
    for(const m of src.p.maps){
      assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
      const arms=Object.keys(src.p.options)
      if(arms.includes('anchor'))arms.push('base')
      for(const a of arms)sourcesByGame.set(m.i+'/'+a,src)
    }
  }
  const primary=new Map()
  function record(t,phase,source,arm,r,link){
    assert.equal(source.p.split,'search')
    const m=primary.get(t.i)
    assert.ok(m&&m.index===t.index&&m.players===t.players)
    const who=arm==='base'?null:t.seat
    const {one,link:saved,receipt}=verified(source.dir,source.key,m,who,arm)
    assert.equal(one.data.repairs.length,0)
    assert.deepEqual(terminal(one.data,t.seat),r)
    assert.ok(r.win&&r.hash===receipt.hash&&receipt.n===r.actions)
    if(link)assert.equal(link,saved)
    const file=relative(root,path(source.dir,m,who,arm)).replaceAll('\\','/')
    const item={phase,arm,file,link:saved,hash:r.hash,losses:r.losses,rounds:r.rounds}
    if(!t.won.some(a=>a.hash===r.hash))t.won.push(item)
  }
  for(const t of ledger){
    const src=sourcesByGame.get(t.i+'/base')
    primary.set(t.i,src.p.maps.find(m=>m.i===t.i))
    for(const [a,r] of Object.entries(t.results))if(r.win)
      record(t,'panel',sourcesByGame.get(t.i+'/'+a),a,r)
    delete t.results
  }
  const todo=()=>ledger.filter(t=>!t.won.length)
  const follow=(phase,rows,choose)=>{
    for(const row of rows){
      const t=ref.get(id(row))
      assert.ok(t&&!t.won.length)
      for(const a of row.paid)if(a.result.win)record(t,phase,choose(a),a.arm,a.result,a.link)
    }
  }
  assert.equal(todo().length,196)
  follow('rescue',read(res,'budget-8'),()=>res)
  assert.equal(todo().length,118)
  const kill=bind('tideline-hold',hold),raid=bind('tideline-hit',hit),more=bind('tideline/pivot',pivot)
  const first=bind('tideline-hit',raid.p.initial),later=bind('tideline-hit',raid.p.source)
  assert.equal(more.p.parent,hit)
  assert.equal(kill.p.from,rescue)
  const a=read(kill,'','rows'),b=read(raid,'budget-8'),c=read(more)
  assert.deepEqual([...a,...b].map(id).sort(),todo().map(id).sort())
  follow('hold',a,x=>bind('tideline-hold',x.key))
  follow('hit',b,x=>x.n<=4?first:['rove','shift','wings'].includes(x.arm)?raid:later)
  follow('pivot',c,()=>more)
  // These earlier illustrations were searched separately. Make sure their
  // wins have not been omitted when computing coverage of distinct seats.
  const examples=get(join(root,'estuary/fifth',fifth),'rows')
  assert.equal(digest(examples),get(join(root,'estuary/fifth',fifth),'summary').hash)
  for(const t of examples)if(t.result.win)assert.ok(ref.get(id(t)).won.length)
  const plan={revision:version([...sources('mistvale-evolution-tideline-book.mjs')]),hold,rescue,hit,pivot,fifth,split:'search',engine:environment()}
  const key=digest(plan),dir=join(home,'book',key)
  write(dir,'plan',plan,verify)
  const pending=todo()
  const csv=[['batch','map','seat','players','fog','uniqueWins','source','branch','rounds','losses','trace','file']]
  for(const t of ledger){
    const best=t.won.sort((a,b)=>a.losses-b.losses||a.rounds-b.rounds)[0]
    csv.push([t.index,t.i,t.seat,t.players,t.fog,t.won.length,best?.phase??'',best?.arm??'',best?.rounds??'',best?.losses??'',best?.hash??'',best?.file??''])
  }
  const stats=xs=>{
    const maps=[...Map.groupBy(xs,t=>t.i).values()]
    assert.ok(maps.every(g=>g.length===g[0].players))
    return {maps:maps.length,seats:xs.length,won:count(xs,t=>t.won.length),
      complete:count(maps,g=>g.every(t=>t.won.length)),none:count(maps,g=>g.every(t=>!t.won.length))}
  }
  const summary={key,hash:digest(ledger),...stats(ledger),pending:pending.length,byPlayers:Object.fromEntries([2,3,4].map(n=>[n,stats(ledger.filter(t=>t.players===n))])),
    different:ledger.flatMap(t=>t.won).length,seatCSV:table(dir,'seats',csv,verify),pendingCSV:table(dir,'pending',csv.filter((r,i)=>!i||!r[5]),verify)}
  write(dir,'rows',ledger,verify);write(dir,'summary',summary,verify)
  console.log(JSON.stringify(summary))
}
if(import.meta.main)book(process.argv[2],process.argv.includes('--verify'))
