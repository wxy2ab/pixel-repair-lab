// Precommit all roots and alternatives before generating any outcome.
// A new trial changes one command, then hands control back to the same AI.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {controls} from './mistvale-evolution-duel-book.mjs'
import {evaluate} from './mistvale-evolution-duel-games.mjs'
import {roots,readPursuit} from './mistvale-evolution-duel-pursuit.mjs'
import {contactSearch,focus} from './mistvale-evolution-contact-search.mjs'

const files=['contact-search','contact-field','role-moves','role-matrix',
  'fork-source','fork-play','fork-chain','duel-games','known-forts','rank-cache','duel-pursuit']
  .map(s=>'mistvale-evolution-'+s+'.mjs')
// Preserve the source that sealed both pilot panels. The verification
// runner has since changed to handle a mix of cached and replayed games.
// A fresh training panel belongs to the current runner's own revision.
const corpus='6b8e3b24832737a11d73cd3f940d1f72a255c0034b5440000fca4a466a3b8a2c'
const build=version([import.meta.url,...files])
const source='../training/mistvale/evolution/contact/'+corpus+'/control-source.mjs.txt'
const pilot=version([source,...files])
assert.equal(pilot,corpus)
const revisionOf=group=>group==='train'?build:pilot
const parent=join(root,'training/mistvale/evolution/contact')
export const home=join(parent,pilot)
const tag='contact/'+build
const levels={one:1,three:3,five:5}
const json=(dir,k)=>read(join(dir,k+'.json'))
function snapshot(M,s,z){
  const map=M.mapOf(s),layer=map.layers?.[z]??map
  const {w,h}=layer,known=p=>!s.fog||M.explored(s,p)
  const tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    known({x,y,z})?layer.tiles[y][x]:'?').join(''))
  const units=s.units.filter(t=>t.hp>0&&(t.z??0)===z&&known(t)).map(u=>({
    id:u.id,type:u.type,name:M.stats(u).name?.zh??u.type,side:u.side,x:u.x,y:u.y,z,hp:u.hp,
    mp:u.mp,role:M.formation(u)}))
  return {w,h,tiles,units}
}
export function proposal(M,record,{after=-1,skip=[],start=3}={}){
  let answer=null
  scan(record,({offset,round,action:original,view})=>{
    if(answer||round<start||offset<=after||skip.includes(offset))return
    const s=M.v4Visible(view),f=focus(M,s,original)
    if(!f||f.gap<6||f.gap>26||!s.units.some(u=>!u.side&&u.type==='leader'))return
    const v=s.units.find(u=>u.id===f.enemy)
    if(M.distance(original,v)>=f.gap)return
    const options={reset:[original]},trees={}
    let roots
    for(const [name,depth] of Object.entries(levels)){
      const t=contactSearch(M,view,original,{depth})
      if(!t)return
      const ids=t.ranks.map(r=>digest(r.action)).sort()
      if(roots)assert.deepEqual(ids,roots)
      else roots=ids
      trees[name]=t
      options[name]=[t.ranks.find(x=>!x.original).action]
    }
    const point={offset,round,original,context:{gold:s.gold[0]},options}
    answer={point,board:snapshot(M,s,original.z??0),trees}
  },['move'])
  return answer
}
// A repeated first move has exactly the same controller reset. Simulate it
// once and reuse its outcome. Budget comparisons still pay for the trial.
export function aliases(point){
  const seen=new Map(),names={}
  for(const [arm,orders] of Object.entries(point.options)){
    const hash=digest(orders)
    if(!seen.has(hash))seen.set(hash,arm)
    names[arm]=seen.get(hash)
  }
  return names
}
if(workerData?.startsWith?.(tag+'/')){
  const M=runtime()
  installKnownForts(M)
  if(workerData!==tag+'/repeat')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,t=>{
    if(workerData===tag+'/plan')return proposal(M,t)
    const {record,point,arm,file,repeat}=t
    return evaluate(M,record,[{point,arm}],file,repeat,repeat)
  })
}
export function summarize(rows){
  const offered=rows.filter(t=>t.proposal),arms={}
  for(const arm of ['reset',...Object.keys(levels)]){
    let wins=0,gained=0,lost=0,changed=0,vsOne=0,netOne=0,netReset=0
    for(const r of rows){
      const o=r.original,v=r.results[arm]??o
      wins+=v.win;gained+=v.win&&!o.win;lost+=!v.win&&o.win
      changed+=o.hash!==v.hash
      vsOne+=v.hash!==(r.results.one??o).hash
      netOne+=v.win-(r.results.one??o).win
      netReset+=v.win-(r.results.reset??o).win
    }
    arms[arm]={wins,gained,lost,changed,vsOne,netOne,netReset}
  }
  const stats={ legal:0,roots:0,special:0,skipped:0,cuts:0,nodes:0,deep:0,contact:0 }
  for(const r of offered){
    const t=r.proposal.trees.five
    for(const k of ['legal','roots','special','skipped','cuts','nodes'])stats[k]+=t.stats[k]
    const a=t.ranks.find(v=>!v.original)
    stats.deep+=a.n>=3
    stats.contact+=a.contact
  }
  const recovered=offered.filter(r=>!r.original.win&&Object.keys(levels).some(k=>r.results[k].win))
  const unique=recovered.filter(r=>!r.results.one.win&&!r.results.reset.win)
  return {count:rows.length,offered:offered.length,original:rows.filter(t=>t.original.win).length,
    arms,stats,recovered:recovered.map(t=>t.id),deepOnly:unique.map(t=>t.id)}
}
export function readTrials(group){
  const revision=revisionOf(group),dir=join(parent,revision,group)
  const plan=json(dir,'plan'),rows=packed(join(dir,'rows.json.gz')),summary=json(dir,'summary')
  assert.equal(plan.revision,revision)
  assert.equal(plan.group,group)
  assert.deepEqual(summary,{plan:digest(plan),hash:digest(rows),...summarize(rows)})
  return {dir,plan,rows,summary}
}
function dataset(group){
  if(group==='hard'){
    const db=roots(),p=readPursuit()
    const rows=db.rows.filter(t=>p.remaining.includes(t.id))
    assert.deepEqual(rows.map(t=>t.id),p.remaining)
    return {key:digest([db.key,p.summary]),rows}
  }
  assert.ok(['train','test'].includes(group))
  return controls(group)
}
export async function run({group='hard',threads=5,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=10)
  const revision=revisionOf(group)
  const {key,rows}=dataset(group),dir=join(parent,revision,group)
  const plan={revision,key,group,tasks:rows.map(t=>[t.id,t.base.hash])}
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const path=join(dir,'proposals.json.gz')
    if(!existsSync(path)||verify){
      assert.ok(!locked||existsSync(path))
      const list=await batch(new URL(import.meta.url),tag+'/plan',rows,null,threads)
      if(!existsSync(path))compress(path,list)
      assert.equal(digest(packed(path)),digest(list))
    }
    const list=packed(path)
    assert.equal(list.length,rows.length)
    const seal={plan:digest(plan),proposals:digest(list)}
    write(dir,'seal',seal,locked)
    const out=[],jobs=[]
    for(const [j,record] of rows.entries()){
      const {id,base,proof:{row:{seat,config,i}}}=record,proposal=list[j]
      const r={id,j,i,players:config.races.length,seat,terrain:base.terrain,original:terminal(base,seat),
        proposal,results:{},links:{}}
      out.push(r)
      if(!proposal)continue
      const {point}=proposal
      const names=r.aliases=aliases(point)
      for(const arm of new Set(Object.values(names))){
        const file=join(dir,'games',j+'-'+arm+'.json.gz')
        const job={record,point,arm,file,j}
        // Reserve the canonical arm order before fast or pending results
        // arrive. The digest is sensitive to JSON object key order.
        r.results[arm]=null
        r.links[arm]=null
        if(locked||existsSync(file)){
          const saved=evaluate(null,record,[{point,arm}],file,true)
          if(!repeat||!saved.result.win){
            r.results[arm]=saved.result;r.links[arm]=saved.link
            continue
          }
        }
        jobs.push({...job,repeat})
      }
    }
    console.log(JSON.stringify({dir,eligible:list.filter(Boolean).length,jobs:jobs.length,seal}))
    const results=await batch(new URL(import.meta.url),tag+(repeat?'/repeat':'/play'),jobs,null,threads)
    for(const [k,{j,arm}] of jobs.entries()){
      out[j].results[arm]=results[k].result
      out[j].links[arm]=results[k].link
    }
    for(const r of out)if(r.proposal){
      for(const [arm,key] of Object.entries(r.aliases)){
        r.results[arm]=r.results[key]
        r.links[arm]=r.links[key]
      }
    }
    const dest=join(dir,'rows.json.gz')
    if(!locked&&!existsSync(dest))compress(dest,out)
    assert.equal(digest(packed(dest)),digest(out))
    const summary={plan:digest(plan),hash:digest(out),...summarize(out)}
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(readTrials(group).summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values}=parseArgs({options:{group:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  if(values.threads)values.threads=Number(values.threads)
  await run(values)
}
