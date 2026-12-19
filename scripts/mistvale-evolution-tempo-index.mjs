import assert from 'node:assert/strict'
import {join} from 'node:path'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {evidence} from './mistvale-evolution-sentry-atlas.mjs'
import {summary} from './mistvale-evolution-beacon-atlas.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {home} from './mistvale-evolution-tempo-data.mjs'

const primary='sentry/atlas/e4fb12ae1337700038bbf87999a4047d57af96939856dc31e9b69daddeec4f82',secondary='tempo/vault/304ffa6058a2b22a47b8983244aa9eaa0ae3744236dbf17305d199687c2329f5'
const revision=version([import.meta.url,'mistvale-evolution-sentry-atlas.mjs','mistvale-evolution-tempo-vault.mjs'])
function load(key){
  const dir=join(home,'..',key),prior=read(join(dir,'summary.json')),rows=read(join(dir,'rows.json'))
  assert.equal(digest(read(join(dir,'plan.json'))),prior.key)
  assert.equal(prior.key,key.split('/').at(-1))
  assert.equal(digest(rows),prior.hash)
  assert.equal(rows.length,648)
  return {prior,rows}
}
export function index(verify=false){
  const {prior,rows}=load(primary),b=load(secondary),get=input()
  const added=[]
  for(const [j,old] of rows.entries()){
    const t=b.rows[j]
    assert.deepEqual([t.terrain,t.i,t.seat,t.players,t.index],[old.terrain,old.i,old.seat,old.players,old.index])
    if(!better(old.score,t.score))continue
    const {proof}=get(old),file=join(root,t.witnessed.path)
    const {request,game,link}=packed(file)
    assert.equal(digest([request,game]),link)
    assert.deepEqual(evidence(old,proof,t.arm,file,link,game.data,t.score),
      {arm:t.arm,witnessed:t.witnessed,score:t.score})
    added.push({id:t.i+'/'+t.seat,arm:t.arm,newWin:!old.score.win})
    Object.assign(old,{arm:t.arm,witnessed:t.witnessed,score:t.score})
  }
  const plan={revision,primary,secondary,parents:[digest(prior),digest(b.prior)]}
  const key=digest(plan),dir=join(home,'index',key)
  const stats={key,hash:digest(rows),...summary(rows),added}
  assert.equal(stats.won,prior.won+added.filter(t=>t.newWin).length)
  for(const [k,v] of Object.entries({plan,rows,summary:stats}))write(dir,k,v,verify)
  return {dir,key,stats,rows}
}
if(import.meta.main){
  const {dir,stats}=index(process.argv.includes('--verify'))
  console.log(JSON.stringify({dir,won:stats.won,complete:stats.complete,remaining:stats.remaining.length,added:stats.added}))
}
