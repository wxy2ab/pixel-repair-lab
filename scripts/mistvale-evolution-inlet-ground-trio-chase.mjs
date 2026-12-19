// Narrow follow-up, conditional on a previous exit from the triangle.
// With open vision only, switch once the remaining enemy can be pressured.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {read} from './mistvale-evolution-inlet-ground-recheck-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {wings} from './mistvale-evolution-estuary-hard-wings.mjs'
import {parent,cohort,root} from './mistvale-evolution-inlet-ground-trio-play.mjs'
import {drive as opening} from './mistvale-evolution-inlet-ground-trio-march.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-ground-trio-chase.mjs')])
const source='dd7a4fdffe355404f61ed7f899e02fe9797fc957f89a5f80ea7109396fe555bb'
export function check(v,ratio){
  if(v.fog)return
  const alive=v.units.filter(u=>u.hp>0)
  const friends=alive.filter(u=>!u.side),foes=alive.filter(u=>u.side)
  if(new Set(foes.map(t=>t.side)).size!==1||!foes.some(t=>t.type==='leader'))return
  if(friends.length<ratio*foes.length||friends.length<8)return
  return {army:friends.length,opponents:foes.length,round:v.round}
}
export function pursuit(q){
  return (M,ctx,base,record)=>{
    const normal=opening(q)(M,ctx,base,record)
    let switched=false,attack
    return v=>{
      if(switched)return attack(v)
      const x=check(v,q.ratio)
      if(!x)return normal(v)
      switched=true
      record({stage:'pursue',x})
      attack=wings(M,ctx,base,{start:v.round,fire:v.round,axis:q.axis,size:6,wind:true})
      return attack(v)
    }
  }
}
export function run(mode,num){
  const limit=Number(num),verify=mode==='--verify',from=join(root,source),dir=join(root,revision)
  assert.ok(['--run','--verify'].includes(mode)&&[1,2,3,4].includes(limit))
  const r=cohort()[1],{map,i,seat}=r,base=read(r,r.attempts[0])
  const ref=get(from,'page-4'),stamp=get(from,'sealed-4'),upstream=get(from,'plan')
  eq([i,seat,stamp.chain,stamp.key,ref.i,ref.arm,ref.y.win],[432604,1,digest(ref),digest(upstream),i,'march-1',false])
  const old=verified(join(from,String(i)),stamp.key,map,seat,ref.arm)
  eq(old.link,ref.link)
  const menu=[1,1.3,1,1.3].map((ratio,j)=>({...ref.q,ratio,axis:j<2?-1:1}))
  const hashes=[...r.traces.map(t=>t.hash),get(from,'page-2').y.hash,ref.y.hash]
  const jobs=[{map,seat,hashes,base:r.attempts[0].link,combat:base.data.combat,menu}]
  const plan={revision,parent,title:'chase',split:'search',engine:environment(),opponent,jobs,
    source,reference:ref.link}
  const key=digest(plan),out=join(dir,String(i)),seen=new Set(hashes)
  save(dir,'plan',plan,verify)
  console.log('source',dir)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  let chain=key
  try{
    for(let n=1;n<=limit;n++){
      const q=menu[n-1],arm='chase-'+(n-1),name='page-'+n,sealed=existsSync(join(dir,name+'.json'))
      const play=(check,again)=>runOne(M,mask,map,seat,arm,out,key,pursuit(q),check,again)
      const {one,link}=play(verify||sealed,false),{data,observations,orders}=one
      eq(data.combat,base.data.combat)
      verifyTrace(data)
      for(const e of orders[seat])eq(data.trace[e.offset],[seat,e.round,e.action])
      const y=terminal(data,seat),novel=!seen.has(y.hash),diff=difference(data.trace,base.data.trace)
      const finish=observations.find(t=>t.value.stage==='pursue')??null
      const branch=difference(data.trace,old.one.data.trace)
      if(branch)assert.ok(finish&&branch.offset>=finish.offset&&branch.now[0]===seat)
      if(diff)assert.ok(diff.now[0]===seat&&diff.now[1]>=q.start)
      if(y.win&&(!sealed||verify))eq(play(true,true).link,link)
      const decisions=observations.filter(t=>t.value.stage==='decision')
      const switched=decisions.find(t=>t.value.decision!=='gather')??null
      const row={chain,n,i,seat,arm,link,q,y,novel,diff,decisions,switched,out:data.result.outAt,
        remnant:data.result.remnantTurns[seat],orders:orders[seat].length,recomputed:y.win,
        continuation:{finish,branch}}
      save(dir,name,row,verify||sealed)
      chain=digest(row);seen.add(y.hash)
      console.log(JSON.stringify({i,arm,y,out:row.out,finish}))
    }
    save(dir,'sealed-'+limit,{key,limit,chain,unique:[seen.size]},verify)
  }finally{mask.close();undo()}
}
if(import.meta.main)run(...process.argv.slice(2))
