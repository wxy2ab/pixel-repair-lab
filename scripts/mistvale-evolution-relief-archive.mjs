// Monotone extension: keep every prior witness, add a pivot only when
// its terminal result beats the current incumbent under the same proof.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'

const home=join(root,'training/mistvale/evolution/relief')
const from=join(home,'town/8e1ec0d144b8b6c60c8cdc04d4013e8b836b4732a31050c135aa9ed319ce8ef7'),branch=join(home,'pivot/7cb02b8f165fa3e769a130b0fe52e6c2cd7ce77d881734a2acdfeb3f07a1f284')
const get=(d,n)=>read(join(d,n+'.json'))
function source(folder,prefix=''){
  const meta=get(folder,prefix+'summary'),rows=get(folder,prefix+'rows')
  assert.equal(meta.key,digest(get(folder,'plan')))
  assert.equal(meta.hash,digest(rows))
  return {meta,rows}
}
const id=t=>t.i+'/'+t.seat
export function run(verify=false){
  const {meta,rows}=source(from,'30/'),extra=source(branch)
  const prior=join(root,'training/mistvale/evolution/tempo/index/087d711685ab109c36d74d970079ffd9d41c706873ade3afbb1afc49c2ce0018')
  const old=get(prior,'rows')
  assert.equal(digest(old),get(prior,'summary').hash)
  const sourceFor=input()
  const plan={revision:version([import.meta.url,'mistvale-evolution-relief-pivot.mjs','mistvale-evolution-relief-town.mjs']),
    previous:digest(meta),branch:digest(extra.meta),comparison:digest(old)}
  const key=digest(plan),dir=join(home,'archive',key)
  const jobs=new Map(rows.map(t=>[id(t),t]))
  assert.equal(jobs.size,648)
  assert.equal(old.length,648)
  const accepted=[]
  for(const a of extra.rows){
    const t=jobs.get(a.id)
    if(!a.link||!a.candidate.win||!better(t.score,a.candidate))continue
    const file=join(branch,a.id.replace('/','-')+'.json.gz')
    const {game,request,link}=packed(file)
    const {proof,env}=sourceFor(t)
    assert.equal(request,digest([extra.meta.key,proof,env.config.policy]))
    assert.equal(link,digest([request,game]))
    assert.equal(link,a.link)
    Object.assign(t,evidence(t,proof,'pivot',file,link,game.data,a.candidate))
    accepted.push(a.id)
  }
  let added=0,improved=0
  for(const a of old){
    const t=jobs.get(id(a))
    assert.equal(a.terrain,t.terrain)
    assert.ok(!a.score.win||t.score.win)
    if(!a.score.win&&t.score.win)added++
    if(a.score.win&&a.score.hash!==t.score.hash)improved++
  }
  const distribution=[2,3,4].map(players=>{
    const xs=rows.filter(t=>t.players===players)
    return {players,n:xs.length,won:xs.filter(t=>t.score.win).length}
  })
  const s={key,hash:digest(rows),accepted,...summary(rows),distribution,vsTempo:{added,improved}}
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',s,verify)
  const csv=['map,seat,players,winning_route,rounds,losses,trace_hash',...rows.map(t=>[t.i,t.seat,t.players,
    ...(t.score.win?[t.arm,t.score.rounds,t.score.losses,t.score.hash]:['','','',''])].join(','))].join('\r\n')+'\r\n'
  const file=join(dir,'seats.csv')
  if(verify||existsSync(file))assert.equal(readFileSync(file,'utf8'),csv)
  else writeFileSync(file,csv,{flag:'wx'})
  console.log(JSON.stringify({...s,remaining:undefined,counts:undefined}))
}
if(import.meta.main)run(process.argv.includes('--verify'))
