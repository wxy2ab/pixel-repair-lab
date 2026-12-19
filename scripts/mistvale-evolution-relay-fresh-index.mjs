// Sidecar for confirmed river search wins. This never starts a simulation
// or writes the legacy inventory. Read the latest completed proof per group.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {read,digest,save} from './mistvale-v13-auto-jobs.mjs'
import {better,best} from './mistvale-evolution-relay-learn.mjs'
import {home,label,groupOf,sources} from './mistvale-evolution-relay-fresh-source.mjs'

export const root=join(home,'fresh')
const file=(path,name)=>join(path,name+'.json')
const proofDir=stage=>join(home,'confirmed','focus',groupOf(stage))
const sha=/^[a-f0-9]{64}$/
export function frontier(){
  const stages=[]
  for(let stage=9;existsSync(proofDir(stage));stage++){
    const path=proofDir(stage)
    const names=readdirSync(path).filter(n=>/^round-\d+\.json$/.test(n))
    if(!names.length)break
    const step=names.length
    for(let j=1;j<=step;j++)assert.ok(existsSync(file(path,'round-'+j)),'Missing confirmation')
    const proof=digest(read(file(path,'round-'+step)))
    stages.push({stage,step,proof})
  }
  return stages
}

// Reconstruct relay-check's cumulative selection at every generation.
// Later rounds repeat earlier receipts. Keep only strictly better wins.
export function confirm(report,round,tasks){
  const games=[],selection=[]
  for(const [i,t] of tasks.entries()){
    const row=round.games[i].history
    let old
    for(const g of row){
      if(!g.win||!better(g,old))continue
      old=g
      const {hash,link,rounds,losses,actions,program}=g
      assert.match(link,sha)
      assert.equal(g.stream,0)
      games.push({i,stage:t.stage,map:t.i,hash,link,rounds,losses,actions})
      selection.push({i,program,link})
    }
  }
  const ids=[...new Set(games.map(g=>label(tasks[g.i])))]
  assert.deepEqual(report,{layer:'focus',group:round.group,step:round.step,key:digest(round),
    verified:games.length,ids,improvements:games.length-ids.length,
    actions:games.reduce((n,g)=>n+g.actions,0),games,selection:digest(selection)})
  return games
}

function audit(marker,source){
  const {stage,step,proof}=marker,group=groupOf(stage)
  const {db,archive,choice,tasks,proofs,load}=source
  const dir=join(home,'focus',group),cfg=read(file(dir,'config'))
  const previous=cfg.previous
  assert.deepEqual(cfg,{group,seed:'f195f287491dfbfce796f50d8621f84cdddf25dbd0fac02c23801cd65ed8a941',
    db,ancestor:null,previous,tasks,source:'f3973bc37fe426684eacd8a323742e34edfa76e175a7eb67c7dab3efb9fab430'})
  const labels=tasks.map(label)
  assert.deepEqual(previous,labels.filter(k=>previous.includes(k)))
  let parent=digest(cfg),history=tasks.map(()=>[]),report,receipts
  for(let j=1;j<=step;j++){
    const plan=read(file(dir,'plan-'+j)),round=read(file(dir,'round-'+j))
    assert.deepEqual([plan.parent,plan.step,plan.moves.length],[parent,j,tasks.length])
    assert.deepEqual([round.plan,round.group,round.step,round.previous,round.games.map(g=>g.id)],
      [digest(plan),group,j,previous,labels])
    for(const [i,{id,history:row,index,first}] of round.games.entries()){
      const before=history[i],move=plan.moves[i]
      assert.deepEqual(row.slice(0,before.length),before)
      assert.equal(row.length,before.length+Number(!!move?.program))
      if(previous.includes(id))assert.equal(row.length,0)
      if(move?.program){
        const g=row.at(-1),p=proofs[i]
        assert.deepEqual([g.stage,g.i,g.seat,g.players,g.stream,g.program,g.generation,g.source],
          [stage,tasks[i].i,p.row.seat,p.row.config.sides,0,move.program,j,move.source])
        assert.equal(g.duplicate,g.hash===p.hash||before.some(x=>x.hash===g.hash))
        assert.equal(g.combat,row[0].combat)
      }
      assert.equal(index,best(row))
      assert.equal(first,row.findIndex(g=>g.win))
      history[i]=row
    }
    report=read(file(proofDir(stage),'round-'+j))
    receipts=confirm(report,round,tasks)
    parent=report.key
  }
  assert.equal(digest(report),proof)
  const records=tasks.map((task,i)=>{
    const {row,hash}=proofs[i],id=label(task)
    return {id,...task,terrain:row.terrain,seed:row.config.seed,seat:row.seat,base:hash,
      excluded:previous.includes(id),attempts:history[i].length,wins:[]}
  })
  for(const receipt of receipts){
    const {i,link}=receipt
    assert.deepEqual(read(file(join(home,'confirmed','games'),link)),receipt)
    const {generation,source,duplicate,...expected}=history[i].find(t=>t.link===link)
    assert.equal(duplicate,false)
    const {game,path}=load(i,expected.program)
    assert.deepEqual(game,expected)
    const {hash,rounds,losses,actions,program}=game
    records[i].wins.push({generation,hash,link,path,rounds,losses,actions,program})
  }
  return {...marker,archive,db,choice,parent,records}
}

export function inventory(pages){
  const keys=['id','origin','seed','terrain','hash','link']
  const seen=new Map(keys.map(k=>[k,new Set()]))
  function unique(row,fields){
    for(const k of fields){
      assert.ok(row[k]!=null&&!seen.get(k).has(row[k]),'Duplicate or missing '+k)
      seen.get(k).add(row[k])
    }
  }
  let excluded=0,attempts=0,solved=0,actions=0
  const remaining=[]
  for(const [j,page] of pages.entries()){
    assert.equal(page.stage,j+9)
    for(const t of page.records){
      assert.equal(t.stage,page.stage)
      assert.equal(label(t),t.id)
      unique(t,['id','origin','seed','terrain'])
      attempts+=t.attempts
      if(t.excluded){assert.equal(t.wins.length,0);excluded++;continue}
      if(t.wins.length)solved++
      else remaining.push(t.id)
      for(const w of t.wins){
        unique(w,['hash','link'])
        actions+=w.actions
      }
    }
  }
  const wins=seen.get('link').size
  return {total:{stages:pages.length,tasks:seen.get('id').size,excluded,attempts,solved,
    improvements:wins-solved,wins,actions,remaining:remaining.length},remaining}
}

function stored(folder,key){
  assert.match(key,sha)
  const value=read(file(join(root,folder),key))
  assert.equal(digest(value),key)
  return value
}
function put(folder,value,verify){
  const key=digest(value),path=file(join(root,folder),key)
  if(verify||existsSync(path))assert.deepEqual(stored(folder,key),value)
  else save(path,value)
  return key
}
export function loadIndex(key=read(file(root,'latest')).key){
  const index=stored('history',key)
  const pages=index.keys.map(k=>stored('pages',k))
  assert.deepEqual(index,{split:'search',keys:index.keys,...inventory(pages)})
  return {key,index,pages}
}
function build(verify){
  const last=existsSync(file(root,'latest'))?loadIndex():null
  const markers=verify?last?.pages:frontier()
  assert.ok(markers?.length,'No confirmed training stages')
  assert.ok(markers.length>=(last?.pages.length??0),'Missing archived stages')
  const input=sources(),pages=[],keys=[]
  let refreshed=0
  for(const [k,{stage,step,proof}] of markers.entries()){
    const old=last?.pages[k]
    assert.ok(!old||step>=old.step,'Regressed confirmation')
    if(old&&step===old.step)assert.equal(proof,old.proof)
    if(old&&step>old.step)assert.equal(digest(read(file(proofDir(stage),'round-'+old.step))),old.proof)
    let page=old
    if(verify||!old||step!==old.step){
      page=audit({stage,step,proof},input(stage,pages.at(-1)?.choice))
      if(old){
        assert.deepEqual(old.records.map(t=>t.wins),page.records.map((t,i)=>t.wins.slice(0,old.records[i].wins.length)))
        assert.equal(page.db,old.db)
      }
      refreshed++
    }
    keys.push(put('pages',page,verify))
    pages.push(page)
  }
  const index={split:'search',keys,...inventory(pages)},key=put('history',index,verify)
  if(verify)assert.equal(key,last.key)
  else if(key!==last?.key)save(file(root,'latest'),{key})
  return {key,refreshed,...index.total}
}
export function update({verify=false}={}){
  if(verify)return build(true)
  const release=lock(root)
  try{return build(false)}finally{release()}
}
function running(){
  try{
    const pid=read(join(home,'cycles','trainer.pid'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){
    if(e.code==='ENOENT'||e.code==='ESRCH')return false
    throw e
  }
}
if(import.meta.main){
  const {values:{verify,follow}}=parseArgs({options:{verify:{type:'boolean'},follow:{type:'boolean'}}})
  assert.ok(!verify||!follow)
  let last
  do{
    const active=follow&&running()
    const now=digest(frontier())
    if(now!==last)console.log(JSON.stringify(update({verify})))
    last=now
    if(!active)break
    await delay(30000)
  }while(true)
}
