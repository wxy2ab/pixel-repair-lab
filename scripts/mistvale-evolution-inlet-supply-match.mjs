// Frozen challenger, protected V13.12 at every other seat. Check every
// command and seal only links during play. Score only the complete panel.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor} from './mistvale-evolution-inlet-grid.mjs'
import {liveDriver} from './mistvale-evolution-inlet-grid-player.mjs'
import {launch} from './mistvale-evolution-inlet-supply-policy.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {root as bank,balanced,parameters} from './mistvale-evolution-inlet-supply-panel.mjs'

const revision=version([...sources('mistvale-evolution-inlet-supply-match.mjs')])
const seal='485a69e2d58ddd030c11ffcf05082a1c8d8611bfef2839afcfb57a8ab6874d9c'
const names=['base','supply']
export function setup(){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const p=get(bank,'plan'),models=get(bank,'models')
  assert.deepEqual([digest(p),p.split,p.opponent,p.engine,p.models,get(bank,'seal')],
    [seal,'dev',opponent,environment(),digest(models),{key:seal,maps:432,seats:1296,limited:288}])
  assert.deepEqual(models,parameters())
  balanced(p.maps)
  const plan={revision,split:'dev',seal,engine:p.engine,opponent,models:p.models,names,
    scoring:'All 1296 seats vs V13.12. Stratify by player count. No mid-run score or replacement.'}
  const key=digest(plan)
  return {plan,key,maps:p.maps,models,dir:join(home,'../inlet-supply-match',key)}
}
export function player(c,models){
  const g=domain(c),{player,selector:model,grid}=models.open
  const make=a=>actor(g,a,{player,model})
  if(c.townLimits?.actions)return (...args)=>launch(...args,make,models.quote)
  return (...args)=>liveDriver(...args,g,grid,make)
}
function inspect(map,seat,b,t){
  const {data,orders,observations}=t.one
  assert.deepEqual([b.one.data.combat,data.repairs,t.receipt.repairs],[data.combat,[],0])
  for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
  if(map.config.townLimits?.actions){
    const a=observations.filter(e=>e.value.stage==='supply')
    const offset=b.one.data.trace.findIndex(([s,r])=>s===seat&&r===5)
    if(offset<0){
      assert.deepEqual([a.length,data.hash],[0,b.one.data.hash])
      return
    }
    assert.equal(a.length,1)
    assert.equal(a[0].offset,offset)
    assert.deepEqual(data.trace.slice(0,offset),b.one.data.trace.slice(0,offset))
    assert.ok(['guild','line','base'].includes(a[0].value.arm))
    if(a[0].value.arm==='base')assert.equal(data.hash,b.one.data.hash)
  }
}
export function statistics(rows,maps){
  assert.equal(maps.length,432)
  assert.deepEqual(rows.map(t=>[t.i,t.seat,t.players]),maps.flatMap(m=>m.seats.map(s=>[m.i,s,m.players])))
  const all=report(rows,names)
  const subsets={}
  for(const [key,filter] of Object.entries({
    limited:c=>!!c.townLimits?.actions,open:c=>!c.townLimits?.actions,
    strict:c=>c.townLimits?.actions===1,fog:c=>c.fog==='all',
    leaders:c=>c.victory==='leaders',eliminate:c=>c.victory==='eliminate'
  })){
    const ids=new Set(maps.filter(m=>filter(m.config)).map(m=>m.i))
    subsets[key]=report(rows.filter(t=>ids.has(t.i)),names)
  }
  return {all,subsets}
}
function settle({dir,maps,key}){
  const rows=[]
  let chain=key
  for(const [j,m] of maps.entries()){
    const item=get(dir,'map-'+(j+1)),b=verified(dir,key,m,null,'base')
    const links=[]
    for(const seat of m.seats){
      const t=verified(dir,key,m,seat,'supply')
      inspect(m,seat,b,t)
      links.push(t.link)
      const results={base:terminal(b.one.data,seat),supply:terminal(t.one.data,seat)}
      rows.push({i:m.i,seat,players:m.players,results})
    }
    assert.deepEqual(item,{i:m.i,chain,base:b.link,links})
    chain=digest(item)
  }
  return {rows,summary:{chain,count:rows.length,hash:digest(rows),...statistics(rows,maps)}}
}
export function run(mode){
  const setupData=setup(),{dir,maps,models,plan,key}=setupData
  const verify=mode==='--verify'||mode==='--again'
  assert.ok(verify||mode==='--run')
  const done=verify?()=>{}:lock(dir),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    save(dir,'plan',plan,verify)
    let chain=key,physical=0
    console.log(JSON.stringify({key,seal,maps:maps.length,dir}))
    for(const [j,m] of maps.entries()){
      const name='map-'+(j+1),frozen=existsSync(join(dir,name+'.json')),check=verify||frozen
      const driver=player(m.config,models)
      const play=(s,k,apply)=>frozen&&!verify?verified(dir,key,m,s,k):
        runOne(M,mask,m,s,k,dir,key,apply,check,mode==='--again')
      const b=play(null,'base',null),links=[]
      for(const seat of m.seats){
        const t=play(seat,'supply',driver)
        inspect(m,seat,b,t)
        links.push(t.link)
      }
      const page={i:m.i,chain,base:b.link,links}
      save(dir,name,page,check)
      chain=digest(page)
      physical+=links.length+1
      if(!frozen||(j+1)%36===0)console.log(JSON.stringify({closed:j+1,physical,chain}))
    }
    const {rows,summary}=settle(setupData)
    assert.deepEqual([physical,summary.chain],[1728,chain])
    save(dir,'rows',rows,verify)
    save(dir,'summary',summary,verify)
    console.log(JSON.stringify({sealed:digest(summary),physical}))
  }finally{mask.close();undo();done()}
}
if(import.meta.main)run(process.argv[2])
