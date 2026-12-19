// Search only. After a closed full-seat map, revisit every seat whose
// original opening failed under *all four* contact treatments. Do not
// feed these selected cases back into the prearranged player evaluation.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor,alive} from './mistvale-evolution-inlet-grid.mjs'
import {styles} from './mistvale-evolution-inlet-grid-families.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {root as parent} from './mistvale-evolution-inlet-gap.mjs'
import {queue} from './mistvale-evolution-inlet-gap-bank.mjs'
import {learn,context} from './mistvale-evolution-inlet-variety-learn.mjs'

const revision=version([...sources('mistvale-evolution-inlet-gap-retry.mjs')])
const root=join(home,'gap-retry',revision)
export function lineup(group,model,prior){
  const families=Object.values(styles(group)),arms=families.flat()
  const same=prior.filter(t=>t.group===group)
  const rank=a=>{
    const seen=same.filter(t=>t.results[a])
    const gained=seen.filter(t=>t.results[a].win).length
    const redundant=seen.filter(t=>!t.newArms.includes(a)).length
    return (gained+1-.2*redundant)/(seen.length+3)-.04*model.order.indexOf(a)
  }
  const ordered=arms.slice().sort((a,b)=>rank(b)-rank(a))
  // Always include two members of each style, even after earlier losses.
  const selected=families.length===1?ordered:families.flatMap(f=>ordered.filter(a=>f.includes(a)).slice(0,2))
  return ordered.filter(a=>selected.includes(a))
}
export async function run(limit,mode){
  const verify=mode==='verify'
  assert.ok(['follow','run','verify'].includes(mode)&&Number.isSafeInteger(limit)&&limit>=1&&limit<=80)
  const {key:bank,maps}=queue(),before=stages(184,197),config=before.at(-1).plan.config
  const past=before.flatMap(({plan,rows})=>plan.maps.map(m=>({i:m.i,group:domain(m.config),
    x:context(m.config),results:rows.filter(t=>t.i===m.i).map(t=>t.results)})))
  const spec={revision,bank,old:before.map(t=>t.stamp),split:'search',config}
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),release=verify?()=>{}:lock(root)
  try{
    write(root,'plan',spec,verify)
    console.log(JSON.stringify({revision,limit,mode}))
    const archive=[]
    let chain=digest(spec)
    for(const [j,map] of maps.slice(0,limit).entries()){
      const name='map-'+(j+1),file=join(parent,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(parent))await wait(30000)
      if(mode==='follow'&&!existsSync(file))break
      const stamp=get(parent,name),source=join(parent,String(map.i)),panel=get(source,'rows')
      const setup=get(source,'plan'),group=domain(map.config)
      assert.deepEqual([digest(setup),setup.map,setup.split,digest(panel),panel.map(t=>t.seat)],
        [stamp.key,map,'search',stamp.hash,map.seats])
      const lost=panel.filter(t=>!Object.values(t.results).some(y=>y.win))
      const model=learn(past.filter(t=>t.group===group),context(map.config),['base',...Object.values(styles(group)).flat()])
      const arms=lineup(group,model,archive)
      const plan={stamp,chain,map,group,arms,model,split:'search',seats:lost.map(t=>t.seat)}
      const key=digest(plan),dir=join(root,String(map.i)),closed=existsSync(join(root,name+'.json'))
      write(dir,'plan',plan,closed||verify)
      const rows=closed&&!verify?get(dir,'rows'):lost.map(t=>{
        const {seat}=t
        const base=verified(source,stamp.key,map,null,'base')
        assert.equal(t.links.base,base.link)
        const seen=new Set(Object.values(t.results).map(y=>y.hash))
        const results={},links={},newArms=[]
        for(const a of arms){
          const {one,link}=runOne(M,mask,map,seat,a,dir,key,actor(group,a,config),verify,verify)
          assert.equal(one.data.combat,base.one.data.combat)
          const y=terminal(one.data,seat)
          if(!seen.has(y.hash))newArms.push(a)
          seen.add(y.hash)
          results[a]=y
          links[a]=link
          console.log(JSON.stringify({i:map.i,seat,a,win:y.win,rounds:y.rounds,losses:y.losses}))
        }
        return {i:map.i,seat,group,results,links,newArms}
      })
      archive.push(...rows)
      const report={key,chain,j,i:map.i,hash:digest(rows),attempted:archive.length,
        solved:archive.filter(t=>Object.values(t.results).some(y=>y.win)).length}
      write(dir,'rows',rows,closed||verify)
      write(root,name,report,closed||verify)
      chain=digest(report)
      console.log(JSON.stringify(report))
    }
  }finally{mask.close();undo();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??80),process.argv[3]?.replace(/^--/,'')??'run')
