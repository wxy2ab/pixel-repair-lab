// Completed, unsuccessful pairs only. The original AI and economic
// branches paid for in ground-play are kept as separate controls.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne,opponent} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {rush} from './mistvale-evolution-estuary-hard-charge.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {response} from './mistvale-evolution-toll-position.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {queue} from './mistvale-evolution-inlet-ground-bank.mjs'
import {root as original,arms,index,pick,summarize} from './mistvale-evolution-inlet-ground-play.mjs'

const revision=version([...sources('mistvale-evolution-inlet-ground-rescue.mjs')])
export const root=join(home,'ground-rescue',revision)
export function programs(p){
  if(p.record.frontier.length)return []
  const at=Math.max(3,Math.min(7,p.results.base.rounds-2))
  return [{family:'rush',at,kind:'bow'},{family:'rush',at:at+1,kind:'rider'},
    {family:'defend',at,move:false},{family:'defend',at,move:true}]
}
export function controller(q){
  return (M,ctx,base)=>{
    if(q.family==='rush')return rush(M,ctx,base,{kind:q.kind,at:q.at,save:1})
    const P=masked(visible(M))
    const push=wings(M,ctx,base,{start:2,fire:q.at+1,axis:0,guard:false,size:5,wind:true})
    return live=>{
      if(live.round<q.at||live.round>q.at+5)return push(live)
      const used=new Set(q.move?[]:['move'])
      let driver
      return {next(v=live){
        if(!driver){
          const a=response(P,v,{victory:0},used,'flight')
          if(a){
            used.add(a.reason)
            ctx.notify({stage:'protect',action:a.action,why:a.reason,round:v.round})
            return a.action
          }
        }
        driver??=push(v)
        return driver.next(v)
      }}
    }
  }
}
function retry(M,mask,dir,ticket,base,verify){
  const {map,menu,hashes}=ticket,{i,seat}=map,key=digest(ticket)
  const seen=new Set(hashes),trials=[]
  save(dir,'plan',ticket,verify)
  for(const [j,q] of menu.entries()){
    const arm=q.family+'-'+j,driver=controller(q)
    const {one,link}=runOne(M,mask,map,seat,arm,dir,key,driver,verify,verify)
    const {data,orders}=one
    assert.deepEqual([data.combat,data.repairs],[base.combat,[]])
    for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
    const y=terminal(data,seat),diff=difference(data.trace,base.trace),unique=!seen.has(y.hash)
    if(diff)assert.equal(diff.now[0],seat)
    if(y.win&&unique&&!verify)assert.equal(runOne(M,mask,map,seat,arm,dir,key,driver,true,true).link,link)
    const t={i,seat,arm,q,link,y,diff,orders:orders[seat].length,unique}
    seen.add(y.hash)
    trials.push(t)
    save(dir,arm,t,verify)
    if(!verify)console.log(JSON.stringify({i,arm,win:y.win,rounds:y.rounds,unique}))
  }
  return {i,seat,key,trials}
}
export async function run(limit,mode){
  const verify=mode==='--verify'
  assert.ok(Number.isInteger(limit)&&limit>=1&&limit<=12&&['--verify','--run','--follow'].includes(mode))
  const release=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const bank=queue(),src=get(original,'plan')
    assert.deepEqual([src.split,src.bank,src.arms,src.opponent,src.engine],['search',bank.key,arms,opponent,environment()])
    const plan={revision,source:digest(src),split:'search',usage:'offline-only'}
    save(root,'plan',plan,verify)
    console.log(root)
    const M=native()
    undo=installKnownForts(M);mask=protectedView(M)
    let chain=digest(plan),previous=plan.source
    const history=[],upstream={},totals={maps:0,unresolved:0,trials:0,unique:0,rescued:0}
    for(let j=1;j<=limit;j++){
      const name='pair-'+j,from=join(original,name),dir=join(root,name)
      const check=verify||existsSync(join(root,name+'.json'))
      while(!existsSync(join(from,'closed.json'))){
        assert.ok(!check)
        if(mode!=='--follow'||!alive(original)||existsSync(join(root,'STOP')))return
        await wait(30000)
      }
      if(!check&&existsSync(join(root,'STOP')))return
      const maps=bank.maps.slice(j*2-2,j*2),model=pick(history,maps[0].config)
      const batch=get(from,'plan'),key=digest(batch),pages=[],bases=[]
      assert.deepEqual(batch,{split:'search',maps,model,chain:previous})
      for(const [k,m] of maps.entries()){
        const n=j*2-1+k,srcDir=join(from,''+m.i),data=get(srcDir,'data')
        const page={chain:previous,key,n,index:index(n,m,data.rows),forks:data.forks,hash:digest(data)}
        assert.deepEqual(page,get(original,'map-'+n))
        const item=verified(srcDir,key,m,null,'base')
        assert.deepEqual(terminal(item.one.data,m.seat),page.index.results.base)
        pages.push(page);bases.push(item.one.data)
        previous=digest(page)
      }
      const stats=summarize(model,pages)
      for(const [k,n] of Object.entries(stats))upstream[k]=(upstream[k]??0)+n
      const receipt={chain:previous,key,stats,totals:upstream}
      assert.deepEqual(receipt,get(from,'closed'))
      previous=digest(receipt)
      history.push(...pages.map(t=>({i:t.index.i,x:model.x,results:[t.index.results]})))
      const records=[]
      for(const [k,map] of maps.entries()){
        const p=pages[k].index,menu=programs(p)
        const ticket={chain,previous,map,menu,hashes:p.record.traces.map(t=>t.hash),split:'search'}
        const row=retry(M,mask,join(dir,''+map.i),ticket,bases[k],check)
        records.push(row)
        totals.maps++;totals.unresolved+=Number(menu.length>0)
        totals.trials+=row.trials.length
        totals.unique+=row.trials.filter(t=>t.unique).length
        totals.rescued+=Number(row.trials.some(t=>t.y.win))
      }
      const report={chain,previous,records,totals}
      save(root,name,report,check)
      chain=digest(report)
      console.log(JSON.stringify({j,totals,chain}))
    }
    if(limit===12)save(root,'summary',{chain,totals},verify)
  }finally{mask?.close();undo?.();release()}
}
if(import.meta.main)await run(Number(process.argv[2]??12),process.argv[3]??'--run')
