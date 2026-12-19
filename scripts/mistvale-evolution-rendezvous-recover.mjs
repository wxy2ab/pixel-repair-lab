// This is an audit of recovered training assignments, not a score for one
// policy. No outcome, future command or offline label enters a controller.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {basename,join,relative} from 'node:path'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,source,records,match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {dir as team,squad,accept} from './mistvale-evolution-rendezvous-squad.mjs'
import {dir as tempo,timing} from './mistvale-evolution-rendezvous-tempo.mjs'
import {trained} from './mistvale-evolution-rendezvous-lane-fit.mjs'
import {clashes,nextClash} from './mistvale-evolution-rendezvous-labels.mjs'
import {errors} from './mistvale-evolution-rendezvous-learn.mjs'

const revision=version([import.meta.url,...['runtime','rescue','rendezvous-labels',
  'rendezvous-learn','rendezvous-zones'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const pathOf=p=>relative(home,p).replaceAll('\\','/')
const arms=[[team,'probe'],[tempo,'early'],[tempo,'rush']]

// The notification can precede the first difference when a lead unit
// follows its old order and only its partner moves differently.
function divergence({base,proof:{row:{seat}}},data){
  const first=data.events[0]
  if(first?.original)assert.deepEqual(first.original,base.trace[first.offset][2])
  let offset=first?.offset??0
  while(offset<base.trace.length&&isDeepStrictEqual(base.trace[offset],data.trace[offset]))offset++
  if(offset===base.trace.length){
    assert.equal(data.trace.length,offset)
    assert.equal(data.hash,base.hash)
    return null
  }
  assert.ok(first&&offset<data.trace.length)
  const [actor,round,original]=base.trace[offset]
  assert.equal(actor,seat)
  assert.deepEqual(data.trace[offset].slice(0,2),[seat,round])
  const prefix=traceHash(base.trace.slice(0,offset))
  assert.equal(prefix,traceHash(data.trace.slice(0,offset)))
  return {offset,round,original,action:data.trace[offset][2],prefix}
}

function audit(db,folder,arm){
  const dir=join(folder,'hard',arm),{plan,rows,receipt}=records(dir)
  const tasks=db.rows.map(({id,base,proof})=>
    [id,base.hash,arm==='probe'||proof.row.config.victory==='leaders'])
  assert.deepEqual(plan,{revision:basename(folder),group:'hard',arm,source:db.key,tasks})
  assert.equal(rows.length,tasks.length)
  const games=join(dir,'games'),logs=[],wins=[]
  for(const [j,record] of db.rows.entries()){
    const {base,proof,id}=record,{seat,i,config}=proof.row
    const original=terminal(base,seat),played=tasks[j][2]
    assert.equal(original.win,false)
    const row={id,i,seat,j,players:config.races.length,terrain:base.terrain,original,played,
      first:null,count:0,link:null,result:original}
    if(played){
      const file=join(games,j+'.json.gz'),key=digest([receipt.plan,j,proof])
      const {data,link}=packed(file)
      assert.equal(digest([key,data]),link,file)
      const result=check(record,data),fork=divergence(record,data)
      Object.assign(row,{result,link,first:data.events[0]??null,count:data.events.length})
      logs.push({j,id,link,hash:data.hash,notified:row.first?.offset??null,fork})
      if(result.win){
        assert.ok(fork)
        wins.push({arm,row,record,file,key,data,fork})
      }
    }
    assert.deepEqual(row,rows[j],arm+' / '+id)
  }
  assert.deepEqual(readdirSync(games).filter(k=>k.endsWith('.json.gz')).sort(),
    logs.map(t=>t.j+'.json.gz').sort())
  assert.equal(logs.length,receipt.stats.played)
  assert.equal(logs.filter(t=>t.fork).length,receipt.stats.changed)
  assert.equal(wins.length,receipt.stats.gained)
  return {wins,archive:{path:pathOf(dir),receipt,logs}}
}

// The forecast is made at the beginning of the turn. Measure it from that
// frame, even if the actual edit happened much later in the order queue.
function timeline(M,proof,game,fork,first){
  const {seat,config}=proof.row,players=config.races.length
  const events=clashes(M,{proof,base:game})
  const attack=events.find(e=>e.actor===seat)??null
  const received=events.find(e=>e.defender===seat)??null
  const contact=events.find(e=>e.actor===seat||e.defender===seat)??null
  const after=nextClash(events,seat,fork.offset,fork.round,Infinity)
  const frame=game.trace.findIndex(([k,r])=>k===seat&&r===first.round)
  assert.ok(frame>=0&&frame<=first.offset)
  const actual=nextClash(events,seat,frame,first.round)
  const zones=first.prediction?.zones.map(zone=>({
    other:(seat+zone.side)%players,
    error:actual?{...errors(zone,actual,seat,players),steps:Math.abs(actual.step-zone.step),
      initiative:(zone.init>=.5)===actual.initiated}:null
  }))??null
  return {hash:digest(events),count:events.length,global:events[0]??null,contact,attack,received,
    contactBeforeEdit:contact?contact.offset<fork.offset:null,after,frame,actual,zones}
}

function confirm(M,model,{arm,row,record,file,key,data,fork}){
  const {id,proof,base}=record,{j,seat,players,original,result,link,first}=row
  function replay(style){
    const played=match(M,proof,c=>style==='probe'||style==='signal'
      ?squad(M,c,model,style):timing(M,c,style))
    assert.deepEqual(check(record,played),result)
    assert.equal(digest([key,played]),link)
    assert.deepEqual(JSON.parse(JSON.stringify(played)),data)
    return {style,hash:played.hash,digest:digest(played),commands:played.result.commands}
  }
  const replays=[replay(arm)]
  if(arm==='probe'){
    assert.ok(accept(first.x))
    replays.push(replay('signal'))
  }
  const before=timeline(M,proof,base,fork,first)
  const changed=timeline(M,proof,{...data,win:result.win},fork,first)
  assert.equal(before.frame,changed.frame)
  if(before.contactBeforeEdit||changed.contactBeforeEdit)assert.deepEqual(before.contact,changed.contact)
  return {id,j,seat,players,rival:proof.row.rival,terrain:data.terrain,combat:data.combat,
    arm,file:pathOf(file),key,link,original,result,first,fork,replays,before,changed}
}

export function recover(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const M=runtime()
  assert.notEqual(M.stats.name,'cachedStats')
  assert.notEqual(M.heroStats.name,'cachedHero')
  installKnownForts(M)
  const db=source('hard'),{model,seal}=trained()
  const ids=db.rows.map(t=>t.id)
  assert.equal(ids.length,71)
  assert.equal(new Set(ids).size,ids.length)
  const archives={},wins=[]
  for(const [folder,arm] of arms){
    const {archive,wins:found}=audit(db,folder,arm)
    archives[arm]=archive
    wins.push(...found)
  }
  // Scope the incremental receipt to the two known archive wins. Replaying
  // signal on the same map is corroboration, never another recovered map.
  assert.deepEqual(wins.map(t=>[t.arm,t.row.id]),[['probe','2-119'],['early','6-19']])
  const winners=wins.map(t=>confirm(M,model,t))
  const recovered=winners.map(t=>t.id),remaining=ids.filter(id=>!recovered.includes(id))
  assert.equal(remaining.length,69)
  const logs=Object.values(archives).flatMap(t=>t.logs)
  const stats={count:ids.length,played:logs.length,changed:logs.filter(t=>t.fork).length,
    replays:winners.reduce((n,t)=>n+t.replays.length,0),won:recovered.length,remaining:remaining.length}
  const body={revision,group:'hard',source:db.key,model:seal,stats,ids,archives,winners,recovered,remaining}
  const key=digest(body),dir=join(home,'recovery',key),file=join(dir,'summary.json')
  const summary={key,...body},text=JSON.stringify(summary,null,2)+'\n'
  if(!verify&&!existsSync(file)){
    mkdirSync(dir,{recursive:true})
    writeFileSync(file,text,{flag:'wx'})
  }
  assert.ok(readFileSync(file,'utf8')===text,'Recovery receipt changed')
  return {dir,summary}
}

if(import.meta.main){
  const {values:{verify=false}}=parseArgs({options:{verify:{type:'boolean'}}})
  const {dir,summary:{stats,recovered}}=recover(verify)
  console.log(JSON.stringify({verify,path:pathOf(dir),stats,recovered}))
}
