// Single pass over the behavior holdout, on unassisted menus only.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,existsSync,writeFileSync,renameSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
import {network} from './mistvale-rl-actor.mjs'
import {groupedInfer} from './mistvale-rl-group.mjs'
import {observe} from './mistvale-rl-observe.mjs'
import {sample,menu,newTurn,record,encode,actionKey,random} from './mistvale-rl-menu.mjs'
import {proposal,shortlist} from './mistvale-rl-rank.mjs'
const sha=b=>createHash('sha256').update(b).digest('hex')
const load=f=>JSON.parse(readFileSync(f))
const eq=assert.deepEqual
export function assess(rt,m,origin,weights,net){
  const {M,mask}=rt
  const {data,meta}=origin
  eq([meta.mode,meta.j,meta.cap,meta.terrain],['bc',50,48,m.terrain])
  check(rt,m,data)
  const rand=random(meta.seed),states=m.seats.map(()=>({history:{}}))
  const table={},total={},frames=[]
  function note(k,values){
    const counts=table[k]??={}
    for(const [key,value] of Object.entries(values)){
      counts[key]=(counts[key]??0)+Number(value)
      total[key]=(total[key]??0)+Number(value)
    }
  }
  replay(M,mask,m,{...data,repairs:[]},()=>true,(v,a,i,k,r)=>{
    const s=states[k]
    if(s.round!==r){s.round=r;s.turn=newTurn(v)}
    const raw=menu(M,v,s.turn),original=sample(raw,rand,48)
    const o=observe(M,v)
    const full=encode(M,v,o,s.turn,raw,{})
    const learned=shortlist(raw,full.features,original,weights)
    eq(learned.map(t=>t.kind),original.map(t=>t.kind))
    eq(new Set(learned).size,learned.length)
    const previous=s.h
    function choose(options,hist){
      if(options.length===1)return {plain:0,chosen:0}
      return groupedInfer(net,encode(M,v,o,s.turn,options,hist),previous,options)
    }
    const base=choose(original,s.history),rank=choose(learned,{mean:s.previous})
    s.previous=s.history.mean?.slice()
    if(base.h){eq(base.h,rank.h);s.h=base.h}
    // The reference action is not used until both lists and predictions exist.
    const key=actionKey(a)
    const b=original.findIndex(t=>actionKey(t)===key),c=learned.findIndex(t=>actionKey(t)===key)
    note(a.kind,{n:1,raw:raw.length,baseline:b>=0,ranked:c>=0,gained:b<0&&c>=0,lost:b>=0&&c<0,
      plain:base.plain===b,plainRanked:rank.plain===c,group:base.chosen===b,groupRanked:rank.chosen===c})
    frames.push([i,k,r,a.kind,b,c,base.plain,rank.plain,base.chosen,rank.chosen])
    if((i+1)%500===0)console.log(i+1,JSON.stringify(total))
    record(s.turn,a)
  })
  eq(total.n,origin.stats.total)
  eq(total.baseline,785)
  return {total,table,frames}
}
export function run(learned,pre,source){
  const rt=runtime()
  try{
    const origin=load(source)
    const revision=sha(['rank','ranking','group','actor','arena','menu','observe','town','field'].map(n=>
      readFileSync(new URL('./mistvale-rl-'+n+'.mjs',import.meta.url),'utf8')).join('\n'))
    const ticket={revision,model:sha(readFileSync(pre)),proposal:sha(readFileSync(learned)),origin:origin.data.hash}
    const result=assess(rt,mapAt(50),origin,proposal(load(learned)),network(load(pre)))
    const path=join(dirname(learned),'recall-'+sha(JSON.stringify(ticket)).slice(0,16)+'.json')
    if(existsSync(path))eq(load(path),{ticket,...result})
    else{
      const tmp=path+'.'+process.pid+'.tmp'
      writeFileSync(tmp,JSON.stringify({ticket,...result}),{flag:'wx'})
      renameSync(tmp,path)
    }
    console.log(path,JSON.stringify(result.total))
  }finally{rt.close()}
}
if(import.meta.main)run(...process.argv.slice(2).map(p=>resolve(p)))
