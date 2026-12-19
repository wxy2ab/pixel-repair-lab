import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed} from './mistvale-evolution-jobs.mjs'
import {home} from './mistvale-evolution-sequence-hard-games.mjs'
import {contest,options} from './mistvale-evolution-sequence-finish.mjs'
const keys={march:'8a254327b933f6ee5e62acd7df581216315b749e40cf4adc86864742a93e10c2',
  single:'cea5e5ff2e4a5ca6db9c4444b22aac50e878fb2157e670121ca01e019d0d4129'}
export function selected(group){
  const key=keys[group],dir=join(home,'finish-search',key)
  const plan=read(join(dir,'plan.json')),summary=read(join(dir,'summary.json'))
  assert.equal(digest(plan),key)
  assert.equal(summary.key,key)
  const t=summary.rows.find(t=>t.pick===(group==='march'?6:1))
  const moves=read(join(dir,'pick-'+t.pick+'.json'))
  assert.equal(digest(moves),t.hash)
  const best=moves[0]
  const chosen=[best]
  if(!best.hp){
    const second=moves.find(t=>!t.hp&&t.ranks[0]!==best.ranks[0])
    if(second)chosen.push(second)
  }
  return {plan,t,chosen}
}
export function run({group='march',...opts}={}){
  const {plan,t,chosen}=selected(group)
  const result=contest(chosen.map(u=>[t.pick,u.ranks]),'finish-'+group,import.meta.url,opts)
  const ref=packed(join(home,plan.base,'volley-0','6-39.json.gz'))
  assert.equal(plan.link,ref.link)
  for(const [i,game] of result.all.entries()){
    const {data}=packed(game.file),n=plan.mark.offset
    const line=[t.action,...chosen[i].line]
    assert.deepEqual(data.trace.slice(0,n),ref.data.trace.slice(0,n))
    assert.deepEqual(data.trace.slice(n,n+line.length).map(u=>u[2]),line)
  }
  return result
}
if(import.meta.main)run(options())
