// A refill already in the bag satisfies a one-use procurement test. For a
// multi-use reserve, separately ask whether an additional one is affordable.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {watch} from './mistvale-evolution-inlet-keepguard-play.mjs'
import {bridge} from './mistvale-evolution-inlet-keepguard-bridge.mjs'
import {root as prior} from './mistvale-evolution-inlet-keepguard-bridge-play.mjs'

const revision=version([...sources('mistvale-evolution-inlet-keepguard-reserve.mjs')])
export const root=join(prior,'stock-'+revision.slice(0,12))
export function reserve(q,p){
  return (M,ctx,base,record)=>{
    const step=bridge(q,p)(M,ctx,base,record)
    let done=false
    return view=>{
      let driver
      return {next(v=view){
        if(!driver&&!done&&!v.fog&&v.round>=5&&v.round<=12){
          const stock=v.bag.tailwind??0
          if(stock>=p.depth)done=true
          else if(stock){
            const s=M.v4Visible(v),a=M.v11Orders.craft(s,'tailwind')
            if(a?.op==='craft'&&M.economy.quote(s,a)){
              ctx.notify({stage:'reserve',round:v.round,stock,action:a})
              return a
            }
          }
        }
        driver??=step(v)
        return driver.next(v)
      }}
    }
  }
}
export function run(verify=false){
  const initial=get(prior,'plan'),base=get(prior,'summary')
  assert.equal(base.key,digest(initial))
  const {map,seat,q}=initial
  assert.deepEqual([initial.split,map.i,map.config.fog],['search',7599,'off'])
  const i=map.i,menu=[2,3,4].flatMap(depth=>['fast','bows','base'].map(lead=>({depth,lead})))
  const plan={revision,map,seat,q,menu,split:'search',parent:base.key}
  const seen=new Set([...initial.known,...base.results.map(t=>t.y.hash)])
  const key=digest(plan)
  save(root,'plan',plan,verify)
  console.log(root)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),results=[]
  try{
    for(const [j,p] of menu.entries()){
      const arm='stock-'+j,player=reserve(q,p)
      const play=(check,again)=>runOne(M,mask,map,seat,arm,root,key,player,check,again)
      const {one,link}=play(verify,false),{data,orders}=one
      const y=terminal(data,seat),novel=!seen.has(y.hash)
      assert.deepEqual(data.repairs,[])
      for(const e of orders[seat])assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
      if(y.win)assert.equal(play(true,true).link,link)
      const launch=one.observations.find(t=>t.value.stage==='launch')??null
      const evidence=watch(map,seat,data)
      const row={i,seat,arm,p,y,link,novel,launch,evidence,recomputed:y.win}
      save(root,arm,row,verify)
      results.push(row)
      seen.add(y.hash)
      console.log(arm,y.win,y.rounds,y.losses,launch?.value.round,novel,evidence.shots.filter(a=>a.side===seat).map(a=>a.r+'@'+a.after))
    }
    save(root,'summary',{key,results},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
