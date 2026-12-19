// Publish a separate, content-addressed view. No simulator or trainer is
// imported here. Each map retains its original and both later witnesses.
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {existsSync,linkSync,mkdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'

const home=fileURLToPath(new URL('../training/mistvale/evolution/',import.meta.url))
const baseline='adbb2995fd365c819707fb6761a8b5187678c4e261392623611af388d16e86fa'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const json=(dir,name)=>read(join(dir,name+'.json'))
const sha=x=>assert.ok(typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),'Invalid SHA-256')
const count=n=>Number.isSafeInteger(n)&&n>=0
const group=stage=>stage<=3?'123':stage<=5?'45':String(stage)
const idOf=g=>g.stage+'-'+g.i
const total=stages=>Object.fromEntries(Object.keys(stages[0]).filter(k=>k!=='stage')
  .map(k=>[k,stages.reduce((n,s)=>n+s[k],0)]))

function checkedHistory(dir){
  const book=json(dir,'latest'),key=digest(book)
  assert.equal(digest(json(join(dir,'history'),key)),key,'Mismatched inventory history')
  return {book,key}
}
function witness(t){
  sha(t.hash)
  sha(t.link)
  assert.ok(count(t.rounds)&&count(t.losses),'Invalid confirmed outcome')
  assert.ok(t.program&&typeof t.program==='object'&&!Array.isArray(t.program),'Missing winning policy')
}
function counts(games,merged){
  return Array.from({length:8},(_,k)=>{
    const stage=k+1,rows=games.slice(128*k,128*k+128)
    const matches=f=>rows.filter(f).length
    const before=matches(g=>g.win),relay=matches(g=>!!g.confirmed)
    const rank=matches(g=>g.rank?.length),overlap=matches(g=>g.confirmed&&g.rank?.length)
    const rankOnly=rank-overlap,added=relay+rankOnly,won=before+added
    const pending=matches(g=>g.candidate&&!g.confirmed&&!g.rank?.length)
    const remaining=rows.length-won
    return {stage,before,...(merged?{relay,rank,overlap,rankOnly}:{}),
      added,won,pending,remaining,unseenWin:remaining-pending}
  })
}

// The relay's verified counter includes each successive improvement. Its
// inventory row points to the last one confirmed when that snapshot was
// published. Do not count a newer proof merely because it exists now.
function verifiedCount(root,a,active){
  const confirmed=active.filter(t=>t.confirmed)
  if(a.verified===confirmed.length)return confirmed.length
  assert.ok(count(a.verified)&&a.verified>confirmed.length&&confirmed.length,
    'Invalid confirmation count')
  const round=json(join(root,'relay/focus',a.group),'round-'+a.step)
  assert.equal(digest(round),a.key,'Changed relay generation')
  let n=0
  for(const {id,stage,i,confirmed:last} of confirmed){
    const index=round.games.findIndex(g=>g.id===id)
    assert.ok(index>=0)
    let best
    for(const t of round.games[index].history){
      if(!t.win)continue
      const key=['rounds','losses','actions'].find(k=>best?.[k]!==t[k])
      if(best&&(!key||best[key]<t[key]))continue
      const {hash,link,rounds,losses,actions}=t
      sha(link)
      assert.deepEqual(json(join(root,'relay/confirmed/games'),link),
        {i:index,stage,map:i,hash,link,rounds,losses,actions})
      n++
      best=t
      if(link===last.link)break
    }
    assert.equal(best?.link,last.link)
  }
  return n
}
function relayStatus(root,base,relay){
  const games=relay.games
  assert.equal(games.length,1024)
  assert.equal(base.games.length,games.length)
  const archives=new Map(relay.archives.map(t=>[t.group,t]))
  assert.equal(archives.size,relay.archives.length)
  for(const [name,a] of archives){
    assert.ok(['123','45','6','7','8'].includes(name)&&count(a.step)&&a.step>0,'Invalid relay cohort')
    sha(a.key)
  }
  for(const [j,t] of games.entries()){
    const original=base.games[j]
    assert.ok(t.stage===1+Math.floor(j/128)&&t.i===j%128&&t.id===idOf(t),'Changed map identity')
    sha(t.origin)
    const {group:cohort,attempts,unique,candidate,confirmed,...immutable}=t
    assert.deepEqual(immutable,original,'Changed pre-relay status for '+t.id)
    const expected=group(t.stage)
    if(t.win||!archives.has(expected)){
      assert.deepEqual(t,original,'Unexpected relay evidence for '+t.id)
      continue
    }
    assert.equal(cohort,expected)
    assert.ok(count(attempts)&&count(unique)&&unique<=attempts,'Invalid relay trial counts')
    if(candidate!==undefined)witness(candidate)
    if(confirmed!==undefined){
      assert.ok(candidate,'Confirmation without discovery')
      witness(confirmed)
    }
  }
  for(const [name,a] of archives){
    const active=games.filter(t=>t.group===name)
    assert.equal(a.verified,verifiedCount(root,a,active))
    assert.equal(a.discovered,active.filter(t=>t.candidate).length)
  }
  const stages=counts(games,false)
  assert.deepEqual(relay.stages,stages)
  assert.deepEqual(relay.total,total(stages))
  assert.deepEqual(relay.remaining,games.filter(t=>!t.win&&!t.confirmed).map(t=>t.id))
}

function rankProofs(games,dir,summary){
  sha(summary.source)
  const study=json(dirname(dir),'summary')
  assert.equal(summary.source,digest(study),'Changed ranking experiment')
  assert.ok(Array.isArray(summary.games))
  const seen=new Set(),links=new Map(),byId=new Map(games.map(g=>[g.id,g]))
  const expected=[]
  // Rebuild the upstream selection as well as checking its file hashes.
  // Otherwise a shortened proof list would silently discard valid victories.
  for(const row of study.rows){
    const {stage,i,id,origin}=row,g=byId.get(id)
    assert.ok(g&&g.stage===stage&&g.i===i&&g.origin===origin,'Unrelated ranking row '+id)
    assert.ok(!seen.has(id)&&!g.win,'Repeated or previously solved ranking row '+id)
    seen.add(id)
    for(const arm of ['ranked','random','guided']){
      assert.equal(row[arm].length,1)
      const t=row[arm][0]
      assert.ok(t.stage===stage&&t.i===i&&t.stream===0&&typeof t.win==='boolean','Wrong ranking root')
      const {hash,link,rounds,losses,actions,program}=t
      sha(link)
      if(links.has(link)){
        assert.deepEqual(links.get(link),t,'Contradictory shared job')
        continue
      }
      links.set(link,t)
      if(t.win)expected.push({stage,i,id,origin,arm,hash,link,rounds,losses,actions,program})
    }
  }
  assert.equal(summary.games.length,expected.length,'Missing or repeated rank proof')
  for(const [j,entry] of summary.games.entries()){
    assert.deepEqual(entry,expected[j],'Unrelated rank proof')
    const {id,actions,link}=entry,g=byId.get(id)
    assert.ok(count(actions)&&actions>0,'Incomplete rank proof')
    witness(entry)
    const proof=json(join(dir,'games'),link)
    assert.deepEqual(proof,entry,'Mismatched proof '+link)
    for(const other of [g.confirmed,g.candidate,...g.rank])if(other){
      if(other.link===link){
        assert.equal(other.hash,entry.hash,'Shared link has different commands')
        assert.deepEqual(other.program,entry.program,'Shared link has different programs')
      }
      if(other.hash===entry.hash){
        assert.equal(other.rounds,entry.rounds)
        assert.equal(other.losses,entry.losses)
        if(other.actions!==undefined)assert.equal(other.actions,actions)
      }
    }
    g.rank.push(entry)
  }
}

function compose(root,expected){
  const relayDir=join(root,'relay/inventory'),rankDir=join(root,'rank/confirmed')
  const base=json(relayDir,'base')
  assert.equal(digest(base),expected,'Changed eight-stage baseline')
  const {book:relay,key}=checkedHistory(relayDir)
  assert.equal(relay.source,expected,'Unrelated relay baseline')
  relayStatus(root,base,relay)
  const summary=json(rankDir,'summary')
  const games=relay.games.map(g=>({...g,rank:[]}))
  rankProofs(games,rankDir,summary)
  for(const g of games)g.solvedBy=g.win?'base':g.confirmed?'relay':g.rank.length?'rank':null
  const source={base:expected,relay:key,rank:digest(summary),confirmation:summary.source}
  const stages=counts(games,true),remaining=games.filter(t=>!t.solvedBy).map(t=>t.id)
  const book={source,archives:relay.archives,total:total(stages),stages,remaining,games}
  assert.equal(book.total.remaining,remaining.length)
  return book
}

// Publish complete bytes only. A concurrent creator can win the history
// link, but no caller can replace an existing immutable history entry.
function publish(path,book,history){
  mkdirSync(dirname(path),{recursive:true})
  const temp=path+'.'+randomUUID()+'.tmp'
  writeFileSync(temp,JSON.stringify(book)+'\n',{flag:'wx'})
  try{
    if(!history)return renameSync(temp,path)
    try{linkSync(temp,path)}catch(e){
      if(e.code!=='EEXIST')throw e
      assert.equal(digest(read(path)),digest(book),'Changed immutable rank history')
    }
  }finally{if(existsSync(temp))unlinkSync(temp)}
}

// A caller supplying a separate archive must explicitly pin its base.
export function union(root,expected,{verify=false}={}){
  const dir=join(root,'rank/inventory'),latest=join(dir,'latest.json')
  const book=compose(root,expected),key=digest(book)
  const prior=verify||existsSync(latest)?checkedHistory(dir):null
  if(verify)assert.equal(prior.key,key,'Stale rank inventory')
  else if(key!==prior?.key){
    if(prior){
      assert.equal(prior.book.source.base,expected)
      assert.ok(prior.book.games.every((t,j)=>!t.solvedBy||book.games[j]?.solvedBy),
        'Refusing to discard a previously confirmed victory')
    }
    const history=join(dir,'history',key+'.json')
    if(existsSync(history))assert.equal(digest(read(history)),key,'Changed immutable rank history')
    else publish(history,book,true)
    publish(latest,book,false)
  }
  const {source,stages,total,remaining}=book
  return {key,source,stages,total,remaining}
}
export function snapshot(options={}){
  return union(home,baseline,options)
}

if(import.meta.main){
  const {values:{verify,follow}}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  assert.ok(!(verify&&follow),'Choose --verify or --follow')
  const file=join(home,'relay/cycles/trainer.pid')
  function current(){
    try{
      const pid=read(file)
      assert.ok(Number.isSafeInteger(pid)&&pid>0&&pid<=0x7fffffff,'Invalid relay trainer PID')
      process.kill(pid,0)
      return pid
    }catch(e){
      if(e.code==='ENOENT'||e.code==='ESRCH')return null
      throw e
    }
  }
  const pid=follow?current():null
  let last
  for(;;){
    const active=pid&&current()===pid
    const {key,source,total,stages}=snapshot({verify})
    if(key!==last)console.log(JSON.stringify({key,source,total,stages}))
    last=key
    if(!active)break
    await delay(30000)
  }
}
