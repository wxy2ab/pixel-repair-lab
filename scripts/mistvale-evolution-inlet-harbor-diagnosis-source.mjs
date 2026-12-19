// A closed 20-map SEARCH prefix. No trainer, arena job, future page or DEV.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {packed} from './mistvale-evolution-jobs.mjs'
import {digest,get,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {forkSeal} from './mistvale-evolution-inlet-ferry-audit.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {open} from './mistvale-v138-ffa.mjs'

const eq=assert.deepEqual
const panel=join(home,'ferry-panel','725cfde93f8430c39d321e5aba18d84747cfd45bccd29583611d5088e6a2b419')
const extraDir=join(home,'ferry-extension','942239f2ea8df68103b68ca72984db8331ec41ee7f0e51dced7303e9f3b78a8e')
const audit=join(home,'ferry-audit','bee82772a7cf989289d2e76319cd33d3b68e37b8ab7be85c09fc0cd2cb3000a1')
const examples=join(home,'ferry-examples','b10621b06ff0ffc9c5389ac4ed428c58a8f00e32bfc734666d21243b497b5a40')
export const seal='1e67e31fbfb4a0dc3ffb0fb8651123e6f8e6c609b1bd592562b98ffee08daa0c'
export function readWarm(){
  const p=get(panel,'plan'),e=get(extraDir,'plan'),plan=get(examples,'plan'),warm=get(examples,'warm')
  const actions=p.actions.concat(e.extra)
  eq([p.split,e.key,plan.split,plan.warm,plan.actions,warm.chain],['search',digest(p),'search',20,actions,seal])
  eq(plan.audit,digest(get(audit,'plan')))
  const groups=get(examples,'warm-groups')
  eq([groups.length,digest(groups),actions.length],[40,warm.hashes.groups,12])
  let chain=plan.audit
  const maps=p.maps.slice(0,20)
  for(const [j,{i,terrain}] of maps.entries()){
    const a=get(audit,'done-'+j)
    eq([a.audit,a.j,a.i,a.panel,a.extension],[chain,j,i,digest(get(panel,'map-'+j)),digest(get(extraDir,'map-'+j))])
    chain=digest(a)
    const page=get(examples,'done-'+j)
    eq([page.chain,page.batch.map(t=>t.group)],[chain,groups.slice(j*2,j*2+2)])
    eq(page.batch.map(t=>[t.group.i,t.group.terrain,t.group.seat]),[[i,terrain,0],[i,terrain,1]])
  }
  eq(chain,seal)
  eq(new Set(maps.map(t=>t.terrain)).size,20)
  return {maps,groups,actions,warm,main:digest(p),additional:digest(e),extra:e.extra}
}

export function* readGames(input){
  const {main,additional,groups,maps,actions}=input
  for(const [j,map] of maps.entries()){
    const {i,terrain}=map
    const g=open(map.config)
    let leaders
    try{leaders=map.seats.map(k=>g.s.units.find(t=>t.side===k&&t.type==='leader').id)}
    finally{g.dispose()}
    const {base,link,map:m}=context(i,0)
    eq(m,map);verifyTrace(base)
    const opening=get(join(panel,String(i)),'opening')
    eq(get(panel,'map-'+j).opening,digest(opening))
    for(const seat of map.seats){
      const ref=groups[j*2+seat],b=terminal(base,seat)
      eq([link,b],[ref.link,ref.base])
      const items=actions.map((spec,n)=>{
        const {start,name}=spec,extra=input.extra.some(t=>t.name===name)
        const key=extra?additional:main,dir=join(extra?extraDir:panel,String(i))
        const cut=opening.offsets[seat][start]
        eq(cut,base.trace.findIndex(([k,r])=>k===seat&&r===start))
        const item=start===1?verified(dir,key,map,seat,name):packed(join(dir,'forks',[i,seat,name].join('-')+'.json.gz'))
        const stamp=start===1?item.link:forkSeal(item,digest([key,i,terrain,link,seat,name,spec,cut]))
        const {data,orders,observations}=item.one
        eq(ref.receipts[n],{hash:data.hash,seal:stamp})
        eq([data.terrain,data.combat,item.receipt.hash],[terrain,base.combat,data.hash])
        verifyTrace(data)
        const depart=spec.depart??start
        const threshold=base.trace.findIndex(([k,r])=>k===seat&&r===depart)
        const until=threshold<0?base.trace.length:threshold
        eq(data.trace.slice(0,until),base.trace.slice(0,until))
        for(const t of orders[seat]){
          assert.ok(t.offset>=until)
          eq(data.trace[t.offset],[seat,t.round,t.action])
        }
        return {spec,y:terminal(data,seat),trace:data.trace,orders:orders[seat],observations,seal:stamp,
          position:opening.positions[seat][start]}
      })
      yield {i,seat,base,b,items,chief:leaders[seat],target:leaders[1-seat],link}
    }
  }
}
