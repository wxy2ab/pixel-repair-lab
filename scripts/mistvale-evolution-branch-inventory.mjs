// A read-only join of the last published ranking inventory with complete
// branch generations. Uncommitted plans never contribute to the count.
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {existsSync,linkSync,mkdirSync,readdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

const home=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const base='adbb2995fd365c819707fb6761a8b5187678c4e261392623611af388d16e86fa'
const groups=['45','6','7','8','123']
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const json=(dir,name)=>read(join(dir,name+'.json'))
const sha=x=>assert.ok(typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),'Invalid SHA-256')
const count=n=>Number.isSafeInteger(n)&&n>=0
const label=t=>t.stage+'-'+t.i
const cohort=stage=>stage<4?'123':stage<6?'45':String(stage)
const sum=(rows,f)=>rows.reduce((s,t)=>s+f(t),0)
const total=stages=>Object.fromEntries(Object.keys(stages[0]).filter(k=>k!=='stage')
  .map(k=>[k,sum(stages,t=>t[k])]))

function published(dir){
  const book=json(dir,'latest'),key=digest(book)
  assert.equal(digest(json(join(dir,'history'),key)),key,'Changed inventory history')
  return {book,key}
}

function counts(games,merged){
  return Array.from({length:8},(_,k)=>{
    const stage=k+1,rows=games.slice(k*128,k*128+128)
    const n=f=>rows.filter(f).length
    const before=n(g=>g.win),relay=n(g=>g.confirmed),rank=n(g=>g.rank.length)
    const overlap=n(g=>g.confirmed&&g.rank.length),rankOnly=rank-overlap
    const branch=n(g=>g.branch?.length),branchOnly=n(g=>g.solvedBy==='branch')
    const branchOverlap=branch-branchOnly,added=relay+rankOnly+branchOnly,won=before+added
    const pending=n(g=>g.candidate&&!g.solvedBy),remaining=rows.length-won
    const extra=merged?{branch,branchOverlap,branchOnly,
      branchAccepted:sum(rows,g=>g.branch.length),
      branchImprovements:sum(rows,g=>g.branch.filter(t=>t.improvement).length)}:{}
    return {stage,before,relay,rank,overlap,rankOnly,...extra,added,won,pending,remaining,unseenWin:remaining-pending}
  })
}

function ranking(root){
  const {book,key}=published(join(root,'rank/inventory'))
  assert.equal(book.source.base,base,'Wrong training baseline')
  for(const k of ['relay','rank','confirmation'])sha(book.source[k])
  assert.equal(book.games.length,1024)
  for(const [j,g] of book.games.entries()){
    assert.ok(g.stage===1+Math.floor(j/128)&&g.i===j%128&&g.id===label(g),'Changed map assignment')
    sha(g.origin)
    assert.ok(typeof g.win==='boolean'&&Array.isArray(g.rank)&&g.branch===undefined)
    assert.ok(!g.win||!g.confirmed&&!g.rank.length)
    assert.equal(g.solvedBy,g.win?'base':g.confirmed?'relay':g.rank.length?'rank':null)
    for(const t of g.rank)assert.ok(t.id===g.id&&label(t)===g.id&&t.origin===g.origin,'Wrong ranking proof')
  }
  const stages=counts(book.games,false)
  assert.deepEqual(book.stages,stages)
  assert.deepEqual(book.total,total(stages))
  assert.deepEqual(book.remaining,book.games.filter(g=>!g.solvedBy).map(g=>g.id))
  return {book,key}
}

function confirm(folder,group,step,index,move,t,g){
  const {stage,i,id,origin,program,rounds,losses,actions,link,hash}=t
  const proof=json(join(folder,'confirmed'),link)
  assert.deepEqual(proof,{i:index,stage,map:i,hash,link,rounds,losses,actions},
    'Changed branch confirmation '+id)
  for(const other of [g.confirmed,...g.rank,...g.branch])if(other){
    if(other.link===link){
      assert.equal(other.hash,hash,'Contradictory job')
      assert.deepEqual(other.program,program)
    }
    if(other.hash===hash){
      assert.equal(other.rounds,rounds)
      assert.equal(other.losses,losses)
      if(other.actions!==undefined)assert.equal(other.actions,actions)
    }
  }
  const repeated=g.branch.some(t=>t.hash===hash)
  const improvement=t.improvement??(!repeated&&(move.source==='refine'||g.branch.length>0))
  assert.ok(typeof improvement==='boolean'&&!(improvement&&repeated),'Invalid branch improvement')
  if(['branch','refine'].includes(move.source))assert.equal(improvement,move.source==='refine')
  g.branch.push({group,step,index,stage,i,id,origin,hash,link,program,rounds,losses,actions,
    prior:t.prior??null,source:move.source??null,improvement})
  g.solvedBy??='branch'
}

function collect(folder,group,index,previous,source){
  const dir=join(folder,group)
  const files=existsSync(dir)?readdirSync(dir).filter(f=>/^round-\d+\.json$/.test(f)):[]
  assert.ok(!previous||files.length>=previous.step,'Missing committed branch generations')
  if(!files.length)return null
  assert.deepEqual(files.sort(),Array.from({length:files.length},(_,j)=>'round-'+(j+1)+'.json').sort(),
    'Incomplete branch generations')
  const cfg=json(dir,'config'),config=digest(cfg)
  assert.equal(String(cfg.group),group)
  if(cfg.source?.confirmed!==undefined){
    assert.equal(cfg.source.confirmed,source.rank,'Changed rank confirmations')
    assert.equal(cfg.source.rank,source.confirmation,'Changed ranking study')
  }
  assert.ok(Array.isArray(cfg.tasks)&&new Set(cfg.tasks.map(label)).size===cfg.tasks.length,'Repeated branch task')
  const games=cfg.tasks.map(task=>{
    const g=index.get(label(task))
    assert.ok(g&&task.stage===g.stage&&task.i===g.i&&task.origin===g.origin&&cohort(g.stage)===group,
      'Unrelated branch assignment')
    return g
  })
  const known=cfg.initial?.map(links=>new Set(links))
  if(known)assert.equal(known.length,games.length)
  let parent=config,accepted=0
  for(let step=1;step<=files.length;step++){
    const plan=json(dir,'plan-'+step),round=json(dir,'round-'+step)
    assert.equal(plan.step,step)
    assert.equal(plan.parent,parent,'Broken branch plan chain')
    assert.equal(String(round.group),group)
    assert.equal(round.step,step)
    assert.equal(round.parent,parent,'Broken branch round chain')
    assert.equal(round.plan,digest(plan),'Changed branch plan')
    assert.ok(Array.isArray(plan.moves)&&plan.moves.length===games.length)
    assert.ok(Array.isArray(round.results)&&round.results.length===games.length)
    for(const [j,g] of games.entries()){
      const t=round.results[j],move=plan.moves[j]
      if(move===null){assert.equal(t,null,'Unplanned branch trial');continue}
      assert.ok(!cfg.excluded?.includes(g.id),'Unexpected trial on excluded map')
      assert.ok(t&&t.stage===g.stage&&t.i===g.i&&t.id===g.id&&t.origin===g.origin,
        'Wrong branch result assignment')
      assert.ok(typeof t.win==='boolean'&&typeof t.accepted==='boolean')
      assert.ok(t.stream===undefined||t.stream===0,'Changed branch stream')
      assert.ok(count(t.actions)&&t.actions>0&&count(t.rounds)&&count(t.losses))
      assert.ok(t.program&&typeof t.program==='object'&&!Array.isArray(t.program))
      assert.deepEqual(t.program,move.program,'Unexpected branch program')
      sha(t.hash)
      sha(t.link)
      if(known){
        assert.ok(known[j].has(t.prior),'Unrelated prior branch')
        known[j].add(t.link)
      }
      if(t.win&&t.accepted){
        confirm(folder,group,step,j,move,t,g)
        accepted++
      }
    }
    const completed=round.results.filter(Boolean)
    if(round.attempts!==undefined)assert.equal(round.attempts,completed.length)
    if(round.actions!==undefined)assert.equal(round.actions,sum(completed,t=>t.actions))
    if(round.newWins!==undefined)assert.deepEqual(round.newWins,completed.filter(t=>t.win&&t.accepted&&!t.improvement).map(label))
    if(round.improved!==undefined)assert.deepEqual(round.improved,completed.filter(t=>t.win&&t.accepted&&t.improvement).map(label))
    parent=digest(round)
    if(previous?.step===step)assert.equal(parent,previous.key,'Rewritten branch generation')
  }
  return {group,step:files.length,config,key:parent,accepted}
}

function publish(dir,key,book){
  const file=join(dir,'history',key+'.json')
  mkdirSync(dirname(file),{recursive:true})
  const temp=join(dir,randomUUID()+'.tmp')
  const bytes=JSON.stringify(book)+'\n'
  writeFileSync(temp,bytes,{flag:'wx'})
  try{
    // Only the rolling latest file may be replaced. Give immutable history
    // its own inode so a later edit to latest cannot modify that history.
    const archive=temp+'.history'
    writeFileSync(archive,bytes,{flag:'wx'})
    try{
      try{linkSync(archive,file)}catch(e){
        if(e.code!=='EEXIST')throw e
        assert.equal(digest(read(file)),key,'Changed immutable branch history')
      }
    }finally{unlinkSync(archive)}
    renameSync(temp,join(dir,'latest.json'))
  }finally{if(existsSync(temp))unlinkSync(temp)}
}

export function inventory(root,{verify=false}={}){
  const folder=join(root,'branch'),dir=join(folder,'inventory')
  const prior=verify||existsSync(join(dir,'latest.json'))?published(dir):null
  const {book:upstream,key:rankKey}=ranking(root)
  const games=upstream.games.map(g=>({...g,branch:[]}))
  const index=new Map(games.map(g=>[g.id,g]))
  const branches=groups.map(group=>collect(folder,group,index,
    prior?.book.source.branches.find(t=>t.group===group),upstream.source)).filter(Boolean)
  const source={...upstream.source,inventory:rankKey,branches}
  const stages=counts(games,true),remaining=games.filter(g=>!g.solvedBy).map(g=>g.id)
  const book={source,archives:upstream.archives,total:total(stages),stages,remaining,games}
  assert.equal(book.total.remaining,remaining.length)
  const key=digest(book)
  if(verify)assert.equal(prior.key,key,'Stale branch inventory')
  else if(prior?.key!==key){
    if(prior)assert.ok(prior.book.games.every((t,j)=>games[j].origin===t.origin&&(!t.solvedBy||games[j].solvedBy)),
      'Refusing to discard a confirmed map')
    publish(dir,key,book)
  }
  return {key,source,stages,total:book.total,remaining}
}
export function snapshot(options={}){return inventory(home,options)}

export function running(root){
  return ['relay/cycles/trainer.pid','branch/trainer.pid'].some(name=>{
    try{
      const pid=read(join(root,name))
      assert.ok(Number.isSafeInteger(pid)&&pid>0&&pid<=0x7fffffff,'Invalid trainer PID')
      process.kill(pid,0)
      return true
    }catch(e){
      if(e.code==='ESRCH'||e.code==='ENOENT')return false
      throw e
    }
  })
}
if(import.meta.main){
  const {values:{verify,follow}}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  assert.ok(!(verify&&follow),'Choose --verify or --follow')
  let last
  for(;;){
    const active=follow&&running(home)
    const {key,source,total,stages}=snapshot({verify})
    if(key!==last)console.log(JSON.stringify({key,source,total,stages}))
    last=key
    if(!active)break
    await delay(30000)
  }
}
