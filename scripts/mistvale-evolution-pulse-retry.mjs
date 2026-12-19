// Retry a stalled, confirmed relay generation independently. All timing
// inputs are public. Offline selection and labels may use the finished game.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {reward,best} from './mistvale-evolution-relay-learn.mjs'
import {study} from './mistvale-evolution-relay-games.mjs'
import {player} from './mistvale-evolution-relay-policy.mjs'
import {match,check,files} from './mistvale-evolution-rendezvous-play.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {context} from './mistvale-evolution-joint-search.mjs'
import {decision} from './mistvale-evolution-joint-brain.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,confirmed} from './mistvale-evolution-pulse-status.mjs'

const timing=['approach','contact']
const revision=version([...files,import.meta.url,...['pulse-status','relay-learn','relay-policy','relay-games',
  'joint-brain','joint-search','joint-policy','joint-orders','march-field','duty-line','duty-lord','duty-flank']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])

// One tie per player count, paired with one protected win with the same
// public victory rule and fog. Never choose pairs using the retry outcomes.
export function pairs(book,configs){
  const key=i=>{
    const c=configs[i]
    return [c.sides,c.victory,c.fog].join('/')
  }
  const wins=new Map(),seen=new Set(),jobs=[]
  const eligible=book.games.map((g,i)=>({g,i})).filter(({g})=>!book.previous.includes(g.id))
  for(const {g,i} of eligible)if(g.first>=0&&!wins.has(key(i)))wins.set(key(i),i)
  for(const {g,i} of eligible){
    const n=configs[i].sides
    if(g.first>=0||seen.has(n)||!wins.has(key(i))||g.history.length<3)continue
    if(new Set(g.history.map(reward)).size!==1)continue
    jobs.push([i,wins.get(key(i))])
    seen.add(n)
  }
  return jobs
}
export function chooseParent(g,results){
  const i=best(g.history)
  assert.equal(i,g.index)
  assert.ok(i>=0)
  if(g.first>=0)return i
  const life=k=>results[k].outAt[g.history[k].seat]??results[k].rounds
  // The previous utility ties every eliminated player at zero if the
  // game ends before timeout. Never promote survival over a real win.
  return g.history.reduce((a,t,k)=>reward(t)===reward(g.history[i])&&life(k)>life(a)?k:a,i)
}

function intervention(M,ctx,program,shared,model,arm){
  const choose=player(shared,program)
  const fallback=v=>ctx.fallback(v,choose)
  let history=[],begun=false
  return v=>{
    if(begun)return fallback(v)
    const scene=v.round>=3?context(M,v,history,model):null
    history=[...history.slice(-2),sighting(M,v)]
    if(!scene)return fallback(v)
    const {x}=scene
    const close=x.nearby||x.pressure
    if(!close&&(arm==='contact'||x.chance<.55||x.step>3))return fallback(v)
    const modes=close?['focus','wall','wing']:['zone0','wing']
    let mode
    const branch={memory:ctx.memory,fallback,notify:e=>ctx.notify({...e,x,mode})}
    return decision(M,v,branch,model,scene,modes.map(mode=>({mode})),pick=>{
      begun=true
      mode=pick.mode
    })
  }
}
function loadParent(db,i,g){
  const proof=db.proofs[i],{seat}=proof.row
  const archive=g.history.map(t=>{
    const job=db.job(i,t.program)
    const file=join(home,'relay','games',g.id,digest(job)+'.json.gz')
    const {link,data}=packed(file)
    assert.equal(t.stream,0)
    assert.equal(link,t.link)
    assert.equal(link,digest([job,data]))
    assert.equal(data.hash,t.hash)
    assert.equal(data.terrain,proof.row.terrain)
    assert.equal(terminal(data,seat).win,t.win)
    return data
  })
  const picked=chooseParent(g,archive.map(d=>d.result))
  return {id:g.id,proof,base:archive[picked],picked,previous:g.index,program:g.history[picked].program,
    hashes:g.history.map(t=>t.hash)}
}
function label(record,arm,data){
  const {id,picked,previous,proof:{row:{seat}},base,hashes}=record
  const parent=terminal(base,seat),result=check(record,data),first=data.events[0]
  const survival=d=>d.result.outAt[seat]??d.result.rounds
  const change=Number(result.win)-Number(parent.win)
  return {id,arm,picked,previous,terrain:base.terrain,parent,result,
    public:first?{x:first.x,mode:first.mode}:null,
    changed:parent.hash!==result.hash,novel:!hashes.includes(result.hash),
    label:{change,survival:survival(data)-survival(base),timeouts:Number(result.timeout)-Number(parent.timeout)}}
}
export function summary(rows){
  return Object.fromEntries(timing.map(arm=>{
    const all=rows.filter(t=>t.arm===arm),labels=all.filter(t=>t.public&&t.changed)
    return [arm,{maps:all.length,labels:labels.length,novel:all.filter(t=>t.novel).length,
      rescued:all.filter(t=>t.label.change>0).map(t=>t.id),lost:all.filter(t=>t.label.change<0).map(t=>t.id)}]
  }))
}
export async function retry({group='river-9',step=9,verify=false}={}){
  assert.match(group,/^river-(?:9|[1-9]\d+)$/)
  const {book,stats}=confirmed(group,step)
  assert.ok(stats.dry>=3&&stats.flat,'No stalled cohort')
  const db=await study(group,{threads:1,verify:true})
  assert.deepEqual(book.games.map(g=>g.id),db.tasks.map(t=>t.stage+'-'+t.i))
  const ids=pairs(book,db.proofs.map(t=>t.row.config)).flat()
  assert.ok(ids.length)
  const records=ids.map(i=>loadParent(db,i,book.games[i]))
  const {model,seal}=loadModel()
  const plan={revision,group,step,proof:stats.key,source:db.key,seal,timing,
    assignments:records.map(t=>[t.id,t.base.hash,t.previous,t.picked,t.base.win])}
  const key=digest(plan),dir=join(home,'pulse',key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  const M=runtime(),restore=installKnownForts(M)
  try{
    write(dir,'plan',plan,locked)
    const rows=[]
    console.log(JSON.stringify({key,group,step,assignments:plan.assignments.map(([id,,a,b,w])=>[id,a,b,w])}))
    for(const record of records)for(const arm of timing){
      const {id,proof,program}=record,file=join(dir,id+'-'+arm+'.json.gz')
      const play=()=>match(M,proof,ctx=>intervention(M,ctx,program,db.shared,model,arm))
      if(!existsSync(file)){
        assert.ok(!locked,'Missing sealed retry')
        const data=play()
        const row=label(record,arm,data)
        compress(file,{link:digest([key,row,data]),data})
      }
      const {link,data}=packed(file),row=label(record,arm,data)
      assert.equal(link,digest([key,row,data]))
      if(verify)assert.equal(digest(play()),digest(data),'Changed retry')
      rows.push({...row,link})
      console.log(id,arm,row.public?.mode,row.label.change,row.label.survival)
    }
    // Keep IDs, old outcomes and public inputs in separate fields. One
    // trajectory can be requested by both timing policies on a board.
    const seen=new Set(),labels=[]
    for(const r of rows)if(r.public&&r.changed&&!seen.has(r.result.hash)){
      seen.add(r.result.hash)
      labels.push({group:r.terrain,input:r.public,target:r.label,source:r.link})
    }
    const report={key,stats:summary(rows),rows:digest(rows),labels:digest(labels),examples:labels.length}
    write(dir,'rows',rows,locked)
    write(dir,'labels',labels,locked)
    write(dir,'summary',report,locked)
    console.log(JSON.stringify(report))
    return {dir,rows,labels,report}
  }finally{restore();release()}
}
if(import.meta.main){
  const {values:o}=parseArgs({options:{group:{type:'string'},step:{type:'string'},verify:{type:'boolean'}}})
  await retry({...o,step:Number(o.step??9)})
}
