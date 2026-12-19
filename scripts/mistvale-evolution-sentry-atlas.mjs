// Incremental hindsight coverage only. Never merge controllers from
// different opponents or expose these victory records to a game policy.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed} from './mistvale-evolution-jobs.mjs'
import {folder as atlas,summary} from './mistvale-evolution-beacon-atlas.mjs'
import {home as previous} from './mistvale-evolution-beacon-data.mjs'
import {better} from './mistvale-evolution-beacon-search.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {scan} from './mistvale-evolution-fork-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,setup,revision as lab,selected,receipt} from './mistvale-evolution-sentry-lab.mjs'

const retries='94a65db901e1f3b6a550ed638c7242c3415a25f6a76e1fe8fc411538e81ea44a'
const revision=version([import.meta.url,...['sentry-lab','beacon-atlas','beacon-retry','beacon-search',
  'fork-play','fork-source'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const label=t=>t.i+'/'+t.seat
const path=file=>relative(root,file).replaceAll('\\','/')
export function evidence(t,proof,arm,file,link,data,score){
  const {row}=proof
  assert.deepEqual([row.terrain,row.seat,row.i,row.rival,row.split],[t.terrain,t.seat,t.i,'v1312','search'])
  assert.equal(data.terrain,t.terrain)
  assert.deepEqual(terminal(data,row.seat),score)
  assert.equal(score.win,true)
  assert.equal(score.timeout,false)
  scan({proof,base:{...data,win:true}},undefined,[])
  return {arm,score,witnessed:{path:path(file),proof:digest(proof),link}}
}
export function run({through=160,count=1,verify=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(through)&&through>0&&Number.isInteger(count)&&count>=0&&count<=3)
  const base=read(join(atlas,'summary.json')),archive=read(join(atlas,'rows.json'))
  assert.equal(base.hash,digest(archive))
  assert.equal(archive.length,648)
  const rows=archive.map(t=>({...t,previous:t.score}))
  const byID=new Map(rows.map(t=>[label(t),t]))
  assert.equal(byID.size,648)
  const retry=join(previous,'retry',retries)
  const start=read(join(retry,'plan.json')),prior=read(join(retry,'checkpoint-'+through+'.json'))
  assert.equal(start.source,digest(base))
  assert.equal(prior.n,through)
  assert.equal(digest(start),retries)
  assert.equal(prior.key,retries)
  const get=input(),added=[],blocks=[]
  for(const r of prior.wins){
    const t=byID.get(r.id)
    assert.ok(t&&!t.score.win)
    const {proof,env}=get(t)
    const file=join(retry,'pass-'+r.pass,t.i+'-'+t.seat+'.json.gz')
    const {request,game,link}=packed(file)
    assert.deepEqual(read(join(retry,'proof-'+t.i+'-'+t.seat+'.json')),r)
    assert.equal(request,digest([retries,r.pass,r.arm,proof,env.config.policy]))
    assert.equal(link,r.link)
    assert.equal(link,digest([request,game]))
    Object.assign(t,evidence(t,proof,r.arm,file,link,game.data,r.score))
    added.push({id:r.id,arm:r.arm,origin:'retry',hash:t.score.hash})
  }
  for(const index of [10,11,13].slice(0,count)){
    const db=setup(index),block=read(join(db.dir,'summary.json')),table=read(join(db.dir,'rows.json'))
    assert.equal(block.key,db.key)
    assert.equal(table.length,108)
    assert.equal(digest(table),block.hash)
    const audit=selected(table)
    const checked=read(join(db.dir,'verified.json'))
    assert.deepEqual(checked,{key:db.key,source:digest(block),audit,links:audit.map(({t,name})=>table[t.j].links[name])})
    blocks.push(digest(checked))
    for(const r of table){
      const t=byID.get(label(r))
      assert.deepEqual([r.index,r.terrain,r.players],[t.index,t.terrain,t.players])
      assert.equal(index,t.index)
      const before=t.score
      for(const arm of ['joint','solo']){
        const score=r[arm]
        if(!better(t.score,score))continue
        const task=db.tasks[r.j],{proof,base:original}=db.load(task)
        assert.deepEqual(terminal(original,t.seat),r.base)
        const {hash,value}=receipt(db,task,arm)
        assert.equal(hash,r.links[arm])
        assert.equal(value.data.combat,original.combat)
        const file=join(db.dir,arm,t.i+'-'+t.seat+'.json.gz')
        Object.assign(t,evidence(t,proof,arm,file,hash,value.data,score))
      }
      if(!before.win&&t.score.win)added.push({id:label(t),arm:t.arm,origin:'sentry',hash:t.score.hash})
    }
  }
  const plan={revision,lab,source:digest(base),retries,through,prior:digest(prior),blocks}
  const key=digest(plan),dir=join(home,'atlas',key)
  const report={key,hash:digest(rows),...summary(rows),added}
  assert.equal(report.maps,216)
  assert.equal(report.won,base.won+added.length)
  assert.equal(report.additional,added.length)
  write(dir,'plan',plan,verify)
  write(dir,'rows',rows,verify)
  write(dir,'summary',report,verify)
  console.log(JSON.stringify({dir,won:report.won,none:report.none,complete:report.complete,
    additional:report.additional,refined:report.refined,added:added.filter(t=>t.origin==='sentry')}))
  return report
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},count:{type:'string'},verify:{type:'boolean'}}})
  run({...v,through:Number(v.through??160),count:Number(v.count??1)})
}
