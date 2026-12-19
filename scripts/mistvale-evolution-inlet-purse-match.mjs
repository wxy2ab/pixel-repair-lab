// Run only the new physical games. Score after the whole untouched tail
// and its three paired controls have been sealed, never during training.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,digest,save,get,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {reserve,suite,indices} from './mistvale-evolution-inlet-purse-panel.mjs'
import {liveModel,terms} from './mistvale-evolution-inlet-purse-frozen.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {compare} from './mistvale-evolution-inlet-grid-match.mjs'

const revision=version([...sources('mistvale-evolution-inlet-purse-match.mjs')])
const panel='0cfad35494a07087af6726fdd9a3c54fb05e8ed6d96148c2b1bace5a95ab608d'
const methods=['base','ray','grid','purse']
const fresh=t=>!['base','grid'].includes(t.arm)
function batchMaps(protocol,index){
  return protocol.maps.filter(t=>t.index===index)
}
function jobs(protocol,index){
  return protocol.jobs.filter(t=>Math.floor(t.i/36)===index&&fresh(t))
}
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {protocol,proof}=reserve(true)
  assert.deepEqual([proof.panel,protocol.engine,protocol.opponent],[panel,environment(),opponent])
  const spec={revision,panel,protocol},key=digest(spec)
  return {spec,key,dir:join(home,'../inlet-purse-match',key)}
}
function execute(M,mask,inbox,job,verify){
  const {spec:{protocol:p},key,dir}=inbox
  const {seat,arm,i}=job,m=p.maps.find(t=>t.i===i)
  assert.ok(fresh(job)&&m.config.townLimits.actions)
  const build=a=>actor(domain(m.config),a,{})
  const {one,link}=runOne(M,mask,m,seat,'purse',dir,key,liveModel(p.models,look,build),verify,verify)
  const decisions=one.observations.filter(t=>t.value.stage==='purse')
  assert.equal(decisions.length,1)
  const {value:q,offset}=decisions[0]
  assert.deepEqual([q.arm,q.race,q.victory,one.data.trace[offset].slice(0,2)],
    [arm,m.config.races[seat],m.config.victory,[seat,1]])
  for(const [k,v] of Object.entries(terms(m.config)))assert.equal(q.x[k],v)
  for(const t of one.orders[seat])assert.deepEqual(one.data.trace[t.offset],[seat,t.round,t.action])
  return {i,seat,arm,link}
}
function validateRecords(inbox,index,record){
  const {spec:{protocol},key}=inbox
  assert.deepEqual([record.key,record.index,record.hash],[key,index,digest(record.links)])
  assert.deepEqual(record.links.map(({i,seat,arm})=>({i,seat,arm})),jobs(protocol,index))
}
function sealed(M,inbox,verify){
  const {dir,key,spec:{protocol:p}}=inbox
  const rows=[]
  for(const index of indices){
    const name='batch-'+index,source=get(suite,name),mine=get(dir,name)
    validateRecords(inbox,index,mine)
    assert.equal(source.key,p.previous)
    const maps=batchMaps(p,index)
    assert.deepEqual(source.summary,compare(source.rows,maps))
    for(const row of source.rows){
      const {i,seat,combat}=row,m=maps.find(t=>t.i===i)
      const {arm}=p.jobs.find(t=>t.i===i&&t.seat===seat)
      const results={},links={}
      for(const k of ['base','ray','grid']){
        const ordinary=row.links[k]===row.links.base
        const t=verified(suite,p.previous,m,ordinary?null:seat,ordinary?'base':k)
        assert.deepEqual([t.link,t.one.data.combat,t.receipt.hash,t.receipt.repairs,terminal(t.one.data,seat)],
          [row.links[k],combat,row.results[k].hash,0,row.results[k]])
        if(verify&&(!ordinary||k==='base'&&seat===0))
          assert.deepEqual(t.receipt,check(M,m,t.one,ordinary?null:seat))
        links[k]=t.link;results[k]=row.results[k]
      }
      if(fresh({arm})){
        const t=verified(dir,key,m,seat,'purse')
        const proof=mine.links.find(q=>q.i===i&&q.seat===seat)
        assert.deepEqual([proof.arm,proof.link,t.receipt.hash,t.receipt.repairs,t.one.data.combat],
          [arm,t.link,t.one.data.hash,0,combat])
        results.purse=terminal(t.one.data,seat)
        links.purse=t.link
      }else{
        assert.equal(arm,m.config.townLimits?.actions?'base':'grid')
        results.purse=results[arm]
        links.purse=links[arm]
      }
      rows.push({index,i,seat,players:m.players,group:row.group,arm,combat,links,results,full:m.config.fog==='all'})
    }
  }
  assert.equal(rows.length,1944)
  assert.equal(rows.filter(fresh).length,786)
  const limited=rows.filter(t=>t.group.includes('/limited/'))
  assert.equal(limited.length,1296)
  const summary={key,hash:digest(rows),all:report(rows,methods),limited:report(limited,methods),
    fog:report(rows.filter(t=>t.full),methods)}
  save(dir,'rows',rows,verify)
  save(dir,'summary',summary,verify)
  return summary
}
export async function run(mode){
  assert.ok(['run','verify','plan'].includes(mode))
  const verify=mode==='verify',inbox=setup(),{spec,dir,key}=inbox
  const done=verify?()=>{}:lock(dir)
  let undo,mask
  try{
    save(dir,'plan',spec,verify)
    console.log(JSON.stringify({mode,key,revision}))
    if(mode==='plan')return
    const M=native()
    undo=installKnownForts(M)
    mask=protectedView(M)
    for(const index of indices){
      const name='batch-'+index,closed=existsSync(join(dir,name+'.json'))
      if(!closed||verify){
        const links=[]
        for(const job of jobs(spec.protocol,index)){
          links.push(execute(M,mask,inbox,job,verify))
          if(links.length%10===0)console.log(JSON.stringify({index,played:links.length}))
        }
        save(dir,name,{key,index,hash:digest(links),links},verify||closed)
      }
      const record=get(dir,name)
      validateRecords(inbox,index,record)
      console.log(JSON.stringify({index,closed:record.links.length}))
    }
    const prior=join(suite,'summary.json')
    while(!verify&&!existsSync(prior)&&alive(suite))await wait(60000)
    if(!verify&&!existsSync(prior))return console.log('All changed paths ready. Paired suite still incomplete.')
    assert.equal(get(suite,'summary').key,spec.protocol.previous)
    const evaluated=sealed(M,inbox,verify)
    console.log(JSON.stringify(evaluated.limited.all.pairs.purseVsGrid))
  }finally{mask?.close();undo?.();done()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')
