// Deduplicated recovery evidence, restricted to the 230 frozen SEARCH
// seats. Report existence of a win separately from any one policy's rate.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as series,read,has} from './mistvale-evolution-inlet-jetty-series.mjs'
import {root as sprint} from './mistvale-evolution-inlet-jetty-sprint.mjs'
import {root as duels} from './mistvale-evolution-inlet-jetty-duel-match.mjs'
import {original} from './mistvale-evolution-inlet-jetty-source.mjs'

const revision=version(['mistvale-evolution-inlet-jetty-ledger.mjs'])
const eq=assert.deepEqual
const prior='da39221bb84c2e0d1f1a1e8e7f70d16612a5117ba7c36af74351bdee1cd98d7f'
const archive=join(home,'..','inlet-jetty-coverage',prior)
export const root=join(home,'jetty-ledger')
const id=t=>t.i+'/'+t.seat
function count(rows){
  const n=f=>rows.filter(f).length
  return {seats:rows.length,prior:n(t=>t.prior),tested:n(t=>t.attempts>0),additional:n(t=>!t.prior&&t.wins.length),
    recovered:n(t=>t.prior||t.wins.length),pending:n(t=>!t.prior&&!t.wins.length),
    terrainsPending:new Set(rows.filter(t=>!t.prior&&!t.wins.length).map(t=>t.terrain)).size}
}
export function snapshot(limit){
  const old=get(archive,'summary'),records=get(archive,'rows')
  eq([digest(old),old.rows,old.split,records.length],[prior,digest(records),'search',230])
  const targets=new Map(records.map(t=>[id(t),{i:t.i,seat:t.seat,terrain:t.terrain,group:t.group,players:t.players,
    prior:t.solved,base:t.original.find(q=>q.arm==='base').y,attempts:0,wins:[]}]))
  const jobs={},profiles=[]
  for(const [source,d] of Object.entries({series,sprint,duels})){
    const p=get(d,'plan'),key=digest(p),ids=[]
    eq(p.split,'search')
    for(const [j,q] of p.tasks.entries()){
      if(!q.empty)continue
      if(limit){
        if(!limit[source].ids.includes(j))continue
      }else if(!has(d,(source==='series'?'done-':'seat-')+j))continue
      const r=source==='series'?read(p,key,j):get(d,'seat-'+j)
      const m=p.maps.find(t=>t.i===q.i),label=targets.get(id(q))
      eq([r.i,r.seat,r.terrain,r.results.base],[q.i,q.seat,label.terrain,label.base])
      eq(m.terrain,label.terrain)
      const ref=source==='series'?p.rows.find(t=>id(t)===id(q)):q
      const {saved}=original(m,ref)
      const budget=2*label.base.actions
      ids.push(j)
      for(const [k,y] of Object.entries(r.results)){
        if(k==='base')continue
        label.attempts++
        if(!y.win)continue
        let one,link
        if(source==='duels'&&k!=='duel'){
          const pack=packed(join(d,'forks',q.i+'-'+q.seat+'-'+k+'.json.gz'))
          const request=digest([key,q.i,m.terrain,saved.link,q.seat,k,{start:4},r.offset])
          eq([pack.request,pack.seal,pack.seal],[request,digest([request,pack.one,pack.receipt]),r.branches[k].seal])
          one=pack.one;link=pack.seal
        }else{
          const trial=verified(d,key,m,r.seat,k)
          eq(trial.link,source==='duels'?r.link:r.links[k])
          one=trial.one;link=trial.link
        }
        const data=one.data
        eq([data.combat,data.terrain,data.repairs,terminal(data,r.seat)],[saved.one.data.combat,m.terrain,[],y])
        const group=label.wins.find(t=>t.y.hash===y.hash)
        if(group)group.proofs.push({source,k,link})
        else label.wins.push({y,fits:y.actions<=budget,proofs:[{source,k,link}]})
      }
      if(source==='series'&&[8415,7996].includes(q.i)&&q.seat===1){
        const lines=[]
        for(const [k,y] of Object.entries(r.results)){
          const {one}=k==='base'?saved:verified(d,key,m,q.seat,k)
          const commands=one.data.trace.filter(([s,r])=>s===q.seat&&r<=7).map(t=>t[2])
          const n=kind=>commands.filter(c=>c.kind===kind).length
          lines.push({k,y,early:{recruit:n('recruit'),heroes:n('hireHero')},execution:r.traces[k]?.why??{}})
        }
        profiles.push({i:q.i,seat:q.seat,lines})
      }
    }
    jobs[source]={key,ids}
  }
  if(limit)eq(jobs,limit)
  const rows=[...targets.values()],added=rows.filter(t=>!t.prior&&t.wins.length)
  const stats=count(rows)
  eq(stats.prior,20)
  const summary={revision,split:'search',prior,jobs,stats,rows:digest(rows),profiles:digest(profiles),
    added:added.map(t=>({i:t.i,seat:t.seat,sequences:t.wins.length,within:t.wins.some(v=>v.fits)})),
    byGroup:Object.fromEntries([...Map.groupBy(rows,t=>t.group)].map(([k,v])=>[k,count(v)]))}
  return {rows,profiles,summary}
}
if(import.meta.main){
  const mode=process.argv[2]??'--status',verify=mode==='--verify',key=process.argv[3]
  assert.ok(['--status','--write','--verify'].includes(mode))
  if(verify)assert.match(key,/^[0-9a-f]{64}$/)
  const {rows,profiles,summary}=snapshot(verify?get(join(root,key),'summary').jobs:null)
  const hash=digest(summary),dir=join(root,hash)
  if(verify)eq(key,hash)
  if(mode!=='--status'){
    save(dir,'rows',rows,verify);save(dir,'profiles',profiles,verify);save(dir,'summary',summary,verify)
  }
  console.log(JSON.stringify({hash,stats:summary.stats,added:summary.added}))
}
