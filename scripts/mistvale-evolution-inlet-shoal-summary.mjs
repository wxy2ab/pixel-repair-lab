// Read-only. Never opens unsealed physical games or partial DEV scores.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {home,alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const archive={
  match:'03b5c630af4103330eeb9f384296d6e6ec2f93d654ec0e5952e6ca96b8d26799',
  'net-match':'4984d85fdeb9e3a6d234baa3fb71f5139d90b2de4c477d610ae1c3011a4c1382',
  series:'48d9b5ad2487380457ac5ae349aaa6c577dc6cea0f0a1f5931d1e4885b8f4ac6',
  forecast:'603df8fe5c8755b03a32ba6ea47863ca68b2feb16cc8a2ddba0ad2b01c5cd84d',
  study:'a392b82ffb297232c528fb5c5c9bfb9c08d8a5bf77d1a4eba58f6439336d73ff',
  pilot:'c99df75e5be5814b3cccd4d9bda9971f0bb6c33c62bad4f3f38cedad5f67c5b1'
}
const dir=k=>join(home,'shoal-'+k,archive[k])
const sealed=(d,k='summary')=>existsSync(join(d,k+'.json'))
const eq=assert.deepEqual
function progress(d,completed,limit){
  const finished=sealed(d)
  return {completed,limit,state:finished?'sealed':alive(d)?'running':'stopped'}
}
function neural(rows){
  const names=['base','rules','map','matrix']
  const score=report(rows.map(t=>({i:t.i,players:t.c.n,seat:t.seat,
    results:Object.fromEntries(names.map(k=>[k,t.results[t.routes[k]]]))})),names)
  const brief=t=>({games:t.games,wins:names.map(k=>t.arms[k].wins),timeouts:names.map(k=>t.arms[k].timeouts),
    delta:t.pairs.mapVsBase.deltaPP,bounds:t.pairs.mapVsBase.ci95PP})
  return {names,all:brief(score.all),players:Object.fromEntries(Object.entries(score.byPlayers).map(([n,t])=>[n,brief(t)]))}
}
function development(k){
  const d=dir(k),plan=get(d,'plan'),key=digest(plan)
  eq(plan.split,'dev')
  eq(k==='match'?key:plan.series,archive.match)
  const finished=readdirSync(d).filter(t=>/^done-\d+\.json$/.test(t)).length
  const out=progress(d,finished,360)
  if(out.state==='sealed'){
    const summary=get(d,'summary'),rows=get(d,'rows')
    eq([summary.key,summary.hash,summary.all.games,finished],[key,digest(rows),1080,360])
    Object.assign(out,{all:summary.all,players:summary.byPlayers})
  }
  return out
}
export function status(){
  const s=dir('series'),f=dir('forecast'),h=dir('study'),p=dir('pilot')
  const agenda=get(s,'plan'),upstream=join(home,'variety',agenda.provenance.variety)
  eq([agenda.split,get(f,'plan').source],['search',digest(agenda)])
  const first=get(h,'test')
  eq(digest(first),get(h,'summary').test)
  const groups={retrospective:[],forward:[]},latest={}
  let n=0,b=0
  for(let i=1;i<=30;i++){
    if(!sealed(s,'closed-'+i))break
    const q=get(s,'closed-'+i)
    eq(q.ticket,digest(get(s,'ticket-'+i)))
    const {live,search}=q.totals
    latest[q.tag]={n:q.totals.n,base:live.base.win,frozen:live.frozen.win,auto:live.auto.win,
      search:{full:search.full.hit,auto:search.auto.hit,rescue:search.auto.rescue,polish:search.auto.polish}}
    n=i
    if(!sealed(f,'closed-'+i))continue
    const u=get(f,'closed-'+i),rows=get(f,'rows-'+i)
    eq([b+1,digest(rows),u.source,u.tag],[i,u.rows,digest(q),get(f,'stamp').tags[i-1]])
    groups[u.tag].push(...rows)
    b=i
  }
  const maps=get(p,'plan').maps
  const pilot=progress(p,maps.filter(t=>sealed(join(p,String(t.i)),'page')).length,maps.length)
  if(pilot.state==='sealed'){
    const final=get(p,'summary')
    eq(digest(get(p,'rows')),final.hash)
    pilot.stats=final.stats
  }
  const completed=readdirSync(upstream).filter(k=>/^map-\d+\.json$/.test(k)).length
  return {development:{strategy:development('match'),neural:development('net-match')},
    search:{upstream:{completed,limit:1080,alive:alive(upstream)},series:progress(s,n,30),latest,
      forecast:progress(f,b,30),old:neural(first),retrospective:groups.retrospective.length?neural(groups.retrospective):null,
      forward:groups.forward.length?neural(groups.forward):null,pilot}}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,process.argv.includes('--json')?0:2))
