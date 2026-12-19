// Matched SEARCH diagnostic. Do not submit these games as training data.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {network,player} from './mistvale-rl-actor.mjs'
import {groupedPlayer} from './mistvale-rl-group.mjs'
import {rankedPlayer} from './mistvale-rl-ranked.mjs'
import {proposal} from './mistvale-rl-rank.mjs'
const sha=x=>createHash('sha256').update(x).digest('hex')
const eq=assert.deepEqual
const load=f=>JSON.parse(readFileSync(f))
export function game(rt,m,net,meta,mode='group',selector=null){
  const {M,mask}=rt,{seat,cap,seed}=meta
  assert.ok(m.seats.includes(seat))
  const g=open(m.config),trace=[],kinds={},opening={},forced=[],changed=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const make=selector?rankedPlayer:mode==='group'?groupedPlayer:player
    const players=m.seats.map(k=>{
      if(k!==seat){
        const opp={...M.v1312Model,memory:{}}
        return mask.wrap(v=>M.v1312Turn(v,opp))
      }
      return mask.wrap(make(M,net,{seed:(seed+Math.imul(k+1,0x9e3779b9))>>>0,cap,selector,greedy:true,
        onDecision:({options,chosen,plain,round,seat:owner})=>{
          eq(owner,k)
          const a=options[chosen].kind
          kinds[a]=(kinds[a]??0)+1
          if(round<=7)opening[a]=(opening[a]??0)+1
          if(plain!==undefined&&plain!==chosen)
            changed.push([trace.length,round,options[plain].kind,a])
        },onLimit:r=>forced.push([k,r])}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    const data={combat,trace,result,hash:traceHash(trace)}
    check(rt,m,data)
    return {meta,data,kinds,opening,forced,changed}
  }finally{g.dispose()}
}

export function run(weightFile,oldRoot,outRoot,rankFile=null){
  const selector=rankFile?proposal(load(rankFile)):null
  const variant=selector?'ranked':'group'
  const file=readFileSync(weightFile),net=network(JSON.parse(file))
  const key=sha(file).slice(0,24),fingerprint=sha(JSON.stringify(JSON.parse(file)))
  const from=join(oldRoot,'probe',key)
  const rev=sha(['duel','ranked','rank','group','actor','arena','field','town','menu','observe'].map(n=>
    readFileSync(new URL('./mistvale-rl-'+n+'.mjs',import.meta.url),'utf8')).join('\n')+(selector?sha(readFileSync(rankFile)):''))
  const out=join(outRoot,variant+'-'+rev.slice(0,16),key)
  mkdirSync(out,{recursive:true})
  const rt=runtime()
  try{
    for(let k=0;k<4;k++)for(const j of [84,85,86]){
      if(k>=2+j%3)continue
      if(existsSync(join(outRoot,'STOP')))return
      const name=j+'-'+k,source=join(from,name,'episode.json')
      if(!existsSync(source)){console.log('Not sealed',name);continue}
      const prior=load(source),{meta}=prior,m=mapAt(j)
      eq([meta.mode,meta.j,meta.seat,meta.start,meta.seed,meta.cap,meta.greedy,meta.weights,meta.terrain],
        ['duel',j,k,1,37511+j*10+k,48,true,fingerprint,m.terrain])
      check(rt,m,prior.data)
      const target=join(out,name+'.json'),ticket={...meta,mode:variant,rev,prior:prior.data.hash}
      let result
      if(existsSync(target)){
        result=load(target)
        eq(result.meta,ticket)
        check(rt,m,result.data)
      }else{
        if(j===84&&k===0)eq(game(rt,m,net,meta,'plain').data,prior.data)
        result=game(rt,m,net,ticket,variant,selector)
        const tmp=target+'.'+process.pid+'.tmp'
        writeFileSync(tmp,JSON.stringify(result),{flag:'wx'})
        renameSync(tmp,target)
      }
      console.log(name,prior.data.result.winner,result.data.result.winner,JSON.stringify(result.kinds),
        JSON.stringify(result.opening),result.forced.length,result.changed.length)
    }
  }finally{rt.close()}
}
if(import.meta.main){
  const [weights,old,out,rankFile]=process.argv.slice(2)
  run(resolve(weights),resolve(old),resolve(out),rankFile)
}
