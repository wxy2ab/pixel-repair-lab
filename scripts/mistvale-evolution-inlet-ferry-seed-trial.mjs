import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {context} from './mistvale-evolution-inlet-ford-native.mjs'
import {setup} from './mistvale-evolution-inlet-ferry-panel.mjs'
import {root as vault} from './mistvale-evolution-inlet-ferry-vault.mjs'
import {propose,seed,trust} from './mistvale-evolution-inlet-ferry-seed.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ferry-seed-trial.mjs')])
export const root=join(home,'ferry-seed-trial',revision)
const eq=assert.deepEqual
function stats(rows){
  const n=f=>rows.filter(f).length
  const summary={n:rows.length,improved:n(t=>strict(t.b,t.y))}
  for(const k of ['b','y','gated'])summary[k]={wins:n(t=>t[k].win),saved:n(t=>!t.b.win&&t[k].win),
    lost:n(t=>t.b.win&&!t[k].win),timeouts:n(t=>t[k].timeout)}
  return summary
}
export function run(mode,limit=84){
  const verify=mode!=='run'
  assert.ok(['run','verify','audit'].includes(mode)&&Number.isInteger(limit)&&limit>=0&&limit<=84)
  const plan0=setup(),origin=get(vault,'summary'),pilot=origin.rescued.map(t=>t.keep[0])
  const plan={revision,panel:digest(plan0),pilot,split:'search',exclude:20,
    scope:'Reproduce known solutions, then evaluate a public rule and a learned veto. Pilot never included.'}
  const key=digest(plan),unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    console.log(root)
    save(root,'plan',plan,verify)
    const M=native()
    undo=installKnownForts(M)
    mask=protectedView(M)
    for(const {i,seat,y,name} of pilot){
      const {map}=context(i,seat)
      eq(propose(map.config),name)
      const item=runOne(M,mask,map,seat,name,root,key,seed,verify,mode==='verify')
      eq(terminal(item.one.data,seat),y)
      save(root,'pilot-'+i,{key,i,seat,name,y,link:item.link},verify)
      console.log('pilot',i,name,y.rounds,y.losses)
    }
    const rows=[]
    let chain=key
    for(const [j,map] of plan0.maps.slice(0,limit).entries()){
      if(!verify&&existsSync(join(root,'STOP')))return
      const {i,seats}=map,name=propose(map.config),label='done-'+j
      assert.notEqual(name,'base')
      const closed=verify||existsSync(join(root,label+'.json'))
      const on=seats.map(k=>trust(rows,name,k)),ticket={chain,i,name,on}
      save(root,'proposal-'+j,ticket,closed)
      const batch=seats.map(seat=>{
        const ctx=context(i,seat),b=terminal(ctx.base,seat)
        eq(ctx.map,map)
        const item=runOne(M,mask,map,seat,name,root,digest(ticket),seed,closed,mode==='verify')
        const y=terminal(item.one.data,seat)
        return {i,seat,name,b,y,gated:on[seat]?y:b,link:item.link}
      })
      rows.push(...batch)
      const page={chain,j,batch,control:stats(rows.slice(0,40)),transfer:stats(rows.slice(40))}
      save(root,label,page,closed)
      chain=digest(page)
      console.log(j+1,i,name)
    }
    if(limit===84){
      const test=rows.slice(40)
      const byArm=Object.fromEntries(Array.from(Map.groupBy(test,t=>t.name),([k,v])=>[k,stats(v)]))
      save(root,'rows',rows,verify)
      save(root,'summary',{key,chain,rows:digest(rows),transfer:stats(test),byArm},verify)
    }
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)run(process.argv[2]?.replace(/^--/,''),Number(process.argv[3]??84))
