// The training reader is bound to a particular committed six-stage window.
// Stage 25 is outside both fitting and scoring. Its frozen deployment
// artifacts may only be consulted when the forward stage actually opens.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {schedule} from './mistvale-v13-auto-search.mjs'
import {environment,root,version,unpack,packed} from './mistvale-evolution-jobs.mjs'
import {simulation} from './mistvale-evolution-workers.mjs'
import {selectProbes} from './mistvale-evolution-search.mjs'
import {checkRow} from './mistvale-evolution-quota-labels.mjs'

export const training=Object.freeze([19,20,21,22,23,24])
export const forward=26
export const anchor='1f67a18cd1af4bd4880b766b0992cbb66e326d9cc55ef145c733342c3d971c8e'
const previous='c060669853f03cb7bbd0a957609110ee1614f06f778cd22bfb2f10763926e5c0'
export const home=join(root,'training/mistvale/evolution/quota')
const river=join(root,'training/mistvale/evolution/river')
const file=(k,name)=>join(stagePath(river,k),name+'.json')

export function environmentKey(){
  const config=read(join(river,'config.json'))
  assert.equal(digest(config),'a7ae249c68b8d2fbd728b8037ba87a59647a10b8bb20876f2f711f8152d12410')
  const v2=digest([environment(),version(['../training/mistvale/evolution/v2/train-mistvale-evolution.txt',
    ...['fit','pilot','strategy','search','support','transfer','panels','budget'].map(n=>'mistvale-evolution-'+n+'.mjs'),
    ...['planner','jobs','gate'].map(n=>'mistvale-v13-auto-'+n+'.mjs')])])
  const engine=simulation()
  const source=digest([v2,engine,version(['train-mistvale-evolution.mjs','mistvale-evolution-adapt.mjs'])])
  const up=read(join(river,'upgrade-v3.json'))
  assert.equal(up.current,source)
  assert.equal(up.previous,v2)
  assert.ok(up.first<=training[0])
  return {config,engine,source}
}
function artifact(k,name,hash){
  const value=read(file(k,name))
  assert.equal(digest(value),read(file(k,'summary')).hashes[hash])
  assert.equal(value.stage,k)
  return value
}
function deployed(summary,config){
  const champion=summary.champion?artifact(summary.champion,'model','model'):config.baseline
  const previous=artifact(summary.stage,'model','model')
  const planner=artifact(summary.planner.active,'planner','proposal')
  return {champion,previous,planner}
}
export function history(source){
  let chain=previous
  const commits=training.map(k=>{
    const row=read(file(k,'summary'))
    assert.equal(row.stage,k)
    assert.equal(row.source,source)
    assert.equal(row.hashes.prev,chain)
    chain=digest(row)
    return row
  })
  assert.equal(chain,anchor)
  return commits
}
export function assignments(config,k){
  const jobs=schedule(config,k+8192,'search')
  const selected=selectProbes(jobs,k)
  return jobs.map(t=>({...t,probe:selected.has(t.i)}))
}
export function batch(env,commit){
  const k=commit.stage
  assert.ok(training.includes(k))
  assert.equal(commit.hashes.prev,digest(read(file(k-1,'summary'))))
  const last=read(file(k-1,'summary'))
  const pool={...deployed(last,env.config),challenger:artifact(k,'planner','proposal')}
  const id=digest({source:env.source,pool})
  const tasks=assignments(env.config,k)
  const folder=join(stagePath(river,k),'search')
  assert.deepEqual(readdirSync(folder).filter(s=>s.endsWith('.json.gz')).sort(),
    tasks.map(t=>t.i+'.json.gz').sort())
  const total=createHash('sha256').update('[')
  const rows=tasks.map(job=>{
    const key=digest([id,'search',job,undefined,env.config.budget])
    const row=unpack({key,job,file:join(folder,job.i+'.json.gz')})
    checkRow(row,job,env.config.budget)
    if(job.i)total.update(',')
    total.update(JSON.stringify(row))
    return row
  })
  assert.equal(total.update(']').digest('hex'),commit.hashes.search)
  const data=packed(join(stagePath(river,k),'examples.json.gz'))
  assert.equal(digest(data),commit.hashes.data)
  return {data,rows,pool}
}
export function parent(summary){
  assert.equal(digest(summary),anchor)
  return artifact(summary.planner.active,'planner','proposal')
}

export function prepared(env){
  // Do not create the official stage directory or guess its assignments.
  const k=forward
  if(!existsSync(file(k,'plan'))||!existsSync(file(k,'planner'))||!existsSync(file(k-1,'summary')))return null
  const last=read(file(k-1,'summary'))
  assert.equal(last.stage,k-1)
  assert.equal(last.source,env.source)
  assert.equal(last.hashes.prev,anchor)
  const pool=deployed(last,env.config)
  const plan=read(file(k,'plan')),peer=read(file(k,'planner'))
  assert.equal(peer.stage,k)
  assert.equal(peer.profile,plan.diagnosis.search)
  return {pool,request:{prior:digest(last),plan:digest(plan),peer:digest(peer)}}
}
