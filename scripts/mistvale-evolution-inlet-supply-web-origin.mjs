// Only this candidate's live quote head may leave the training archive.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

export const origin=Object.freeze({
  series:'2f07348c8f78611ff37c6ace77a926ac3c6aa57066b2b58ec059a4c1d548b9de',
  hash:'a61a6cae47ce898810423f23a1aa6ae02d11786bb3f83ba5ea606eac4944be80',
  ticket:'0a7e07dd196cf95784111d8a195728f20da81d1ae68d78159a216f61c49578bc',
  choices:'0c29b57e8a8e75acb92ea1b5acd65acada522f7bb48d0efa713ebb1cac86dcc1',
  split:'search',head:'players.quote',selected:'base'
})
const dir=join(home,'supply-fit',origin.series)
export function validate(m){
  assert.deepEqual(Object.keys(m).sort(),['head','margin','mode'])
  assert.deepEqual([m.mode,m.margin],['quote',.035])
  assert.ok(Array.isArray(m.head)&&m.head.length===2)
  for(const a of m.head)assert.ok(Array.isArray(a)&&a.length===131&&Array.from(a).every(Number.isFinite))
  assert.equal(digest(m),origin.hash)
}
export function readModel(){
  const plan=get(dir,'plan'),ticket=get(dir,'ticket'),heads=get(dir,'heads')
  assert.deepEqual([digest(ticket),ticket.spec,ticket.heads,plan.split,plan.revision],
    [origin.ticket,digest(plan),digest(heads),origin.split,origin.series])
  assert.deepEqual([plan.training,plan.calibration,plan.replay,ticket.selection.player,ticket.selection.challenger],
    [[184,200],[201,204],[205,210],origin.selected,'quote'])
  validate(heads.players.quote)
  return heads.players.quote
}
export function expected(){
  const choices=get(dir,'choices')
  assert.deepEqual([digest(choices),choices.length],[origin.choices,432])
  return choices.map(({i,seat,proposed})=>({i,seat,arm:proposed}))
}

// Keep the old public observations and their corrected cache accounting paired.
// No scores, future orders, map identities or labels enter quote().
export function observations(){
  const folders=[
    ['pivot-data','51c98ce13f5132c16e0bd76bdbab1c2f6b67a7a6ff89fa7ea00c8641036ace05'],
    ['pivot-audit','2807719bdce60ebfb5f284f286a2eb149b92b7f63756b656471a4df07bf6d6ce'],
    ['supply-data','ab29f14867a95d33c89f199b2c1767fd2967269ef9a11a866e4131547c9b5b7d'],
    ['supply-check','2acd88b3c80c519e01214b8a87a6d18496c7d9139c3b79a91a3ddda9d5878907']
  ].map(p=>join(home,...p))
  const seals=folders.map(folder=>get(folder,'summary'))
  const spec=get(dir,'plan'),ticket=get(dir,'ticket')
  assert.deepEqual([digest(ticket),digest(spec),digest(seals)],[origin.ticket,ticket.spec,spec.seal])
  for(const [j,folder] of folders.entries()){
    const p=get(folder,'plan')
    assert.deepEqual([p.split,digest(p),seals[j].pages.length],[origin.split,seals[j].plan,27])
  }
  const out=[]
  for(let index=205;index<=210;index++){
    const [data,plans,check]=[0,2,3].map(j=>{
      const p=get(folders[j],'batch-'+index)
      assert.deepEqual([digest(p),p.index],[seals[j].pages[index-184],index])
      return p
    })
    assert.deepEqual([plans.source,check.forecast,data.rows.length,plans.offers.length],[digest(data),digest(plans),72,72])
    for(const [j,t] of data.rows.entries()){
      const {i,seat,rule,race,invest,enlist,terrain}=t,mark=check.marks[j]
      assert.deepEqual([t.index,mark.i,mark.seat,mark.guild.same,mark.line.same,invest.round,enlist.x.round],
        [index,i,seat,true,true,1,5])
      const input={rule,race,invest,enlist:{x:enlist.x,stats:enlist.stats},offers:plans.offers[j]}
      out.push({input,index,i,seat,terrain,offset:enlist.offset,prefix:enlist.prefix,
        group:rule+'/limited/'+invest.players})
    }
  }
  return out
}
