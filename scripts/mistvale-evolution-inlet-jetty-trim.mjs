// Slow wins stay in the archive. Search shorter execution windows and
// add a different intervention if one type of edit stops making progress.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,alive,digest,get,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {tactic} from './mistvale-evolution-inlet-closure-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {root as source,read,has,setup} from './mistvale-evolution-inlet-jetty-series.mjs'
import {execute,parts} from './mistvale-evolution-inlet-jetty-actors.mjs'

const revision=version([...sources('mistvale-evolution-inlet-jetty-trim.mjs')])
export const root=join(home,'jetty-trim',revision)
const eq=assert.deepEqual
export function initial(row){
  if(!row.empty)return null
  const wins=Object.entries(row.results).filter(([,t])=>t.win).sort((a,b)=>a[1].actions-b[1].actions)
  const cap=2*row.results.base.actions
  if(!wins.length||wins[0][1].actions<=cap)return null
  const [k,y]=wins[0]
  return {k,y,cap,link:row.links[k]}
}
export function propose(start,attempts){
  if(attempts.length>=10)return null
  const successes=attempts.filter(t=>t.y.win)
  if(successes.filter(t=>t.y.actions<=start.cap).length>=2)return null
  const head=[start,...successes].sort((a,b)=>a.y.actions-b.y.actions)[0]
  const best=head.spec?.turn??Math.max(3,Math.min(8,Math.round(start.y.rounds*.24)))
  const stuck=attempts.length>=3&&attempts.slice(-3).every(t=>t.y.actions>=head.y.actions||!t.y.win)
  const used=new Set(attempts.map(t=>t.spec.turn+'/'+t.spec.after))
  const rounds=[...new Set([best,best-1,best+1,4,2,6,8,3,5,7].filter(t=>t>=2&&t<=9))]
  const options=stuck?['rush','volley','base']:['base','rush','volley']
  for(const after of options)for(const turn of rounds){
    if(used.has(turn+'/'+after))continue
    if(stuck&&after!=='base'&&attempts.some(t=>t.spec.after===after&&Math.abs(t.spec.turn-turn)<=1))continue
    return {turn,after,stuck}
  }
  return null
}
function revise(k,{turn,after}){
  return (M,ctx,base,record)=>{
    const prior=execute(k)(M,ctx,base,record)
    const tacticOnly=execute(parts(k)[1])(M,ctx,base,record)
    const active=after==='base'?base:tactic(M,ctx,tacticOnly,after)
    return v=>v.round<=turn?prior(v):v.round<=turn+5?active(v):base(v)
  }
}
export async function run(mode){
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let mask,undo
  try{
    assert.ok(verify||mode==='run'||mode==='follow')
    const {plan:p,key:src}=setup()
    eq(src,digest(get(source,'plan')))
    const plan={revision,source:src,split:'search',limit:10,
      purpose:'Separate offline investment per overlong rescue. Never use oracle labels in the live policy.'}
    const key=digest(plan)
    console.log(root)
    save(root,'plan',plan,verify)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    const M=native(),out=[]
    undo=installKnownForts(M);mask=protectedView(M)
    for(const [j,t] of p.tasks.entries()){
      if(!t.empty)continue
      while(!has(source,'done-'+j)){
        if(stop()||mode==='run')return
        assert.ok(!verify&&alive(source),'Resume jetty-series')
        await wait(20000)
      }
      const r=read(p,src,j),start=initial(r)
      if(!start)continue
      const {i,seat}=r,m=p.maps.find(t=>t.i===i),attempts=[],folder=join(root,String(j))
      let incumbent=start
      for(let spec;(spec=propose(start,attempts));){
        if(stop())return
        const n=attempts.length,arm='window-'+spec.turn+'-'+spec.after,controller=revise(start.k,spec)
        save(folder,'plan-'+n,{key,j,i,seat,origin:start.link,spec,history:digest(attempts)},verify)
        const call=(check,repeat)=>runOne(M,mask,m,seat,arm,root,key,controller,check,repeat)
        const {link,one}=call(verify,verify)
        eq([one.data.combat,one.data.repairs],[r.combat,[]])
        const y=terminal(one.data,seat)
        if(y.win&&!verify)eq(call(true,true).link,link)
        const item={arm,spec,y,link}
        save(folder,'attempt-'+n,item,verify)
        if(improves(incumbent.y,y)&&y.actions<=incumbent.y.actions)incumbent=item
        attempts.push(item)
        console.log(i,seat,arm,y.win,y.actions,y.rounds)
      }
      const eligible=attempts.filter(t=>t.y.win&&t.y.actions<=start.cap)
      const receipt={j,i,seat,start,attempts,eligible,incumbent,paid:attempts.reduce((s,t)=>s+t.y.actions,0)}
      save(root,'receipt-'+j,receipt,verify)
      out.push(digest(receipt))
    }
    save(root,'summary',{key,out},verify)
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,''))
