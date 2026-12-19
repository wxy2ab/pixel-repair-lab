// Conditional action values. One sealed SEARCH opening, one frozen policy,
// paired continuation streams, no simulator information supplied to the actor.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync,renameSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {network,infer,player} from './mistvale-rl-actor.mjs'
import {observe} from './mistvale-rl-observe.mjs'
import {random,newTurn,menu,sample,encode,record,actionKey} from './mistvale-rl-menu.mjs'
const eq=assert.deepEqual
const sha=x=>createHash('sha256').update(x).digest('hex')
const get=f=>JSON.parse(readFileSync(f))
const actions=[{kind:'attack',id:1,target:9,attack:1},{kind:'levelHero',id:1,method:'resources'}]

export function forkPlayer(M,net,seed,first,announce){
  const rand=random(seed),proposals=random(seed^0xbde1a5),history={}
  let hidden,opening=true
  return initial=>{
    const turn=newTurn(initial)
    return {next(v=initial){
      const raw=menu(M,v,turn)
      if(raw.length===1){
        assert.ok(!opening)
        return raw[0]
      }
      const opts=sample(raw,proposals,48)
      const input=encode(M,v,observe(M,v),turn,opts,history)
      const {h,chosen,value}=infer(net,input,hidden,rand)
      hidden=h
      let a=opts[chosen]
      if(opening){
        if(first)a=raw.find(t=>actionKey(t)===actionKey(first))
        assert.ok(a,'Illegal intervention')
        announce({value,action:a,sampled:opts[chosen],raw:raw.length,
          admitted:actions.map(t=>opts.some(b=>actionKey(b)===actionKey(t)))})
        opening=false
      }
      record(turn,a)
      return a
    }}
  }
}
export function branch(rt,m,net,origin,seed,first){
  const {M,mask}=rt,g=open(m.config),trace=[]
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(combat,origin.data.combat)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    for(const [k,r,a] of origin.data.trace.slice(0,origin.stats.prefix)){
      eq([g.side,g.s.round],[k,r])
      assert.ok(g.act(a))
      trace.push([k,r,a])
    }
    eq([g.side,g.s.round,trace.length],[0,7,209])
    let prediction
    const players=m.seats.map(k=>{
      const draw=(seed+Math.imul(k+1,0x9e3779b9))>>>0
      return mask.wrap(k?player(M,net,{seed:draw,cap:48}):
        forkPlayer(M,net,draw,first,t=>{prediction=t}))
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    const data={combat,trace,result,hash:traceHash(trace)}
    check(rt,m,data)
    return {prediction,data}
  }finally{g.dispose()}
}
function keep(file,o){
  if(existsSync(file)){eq(get(file),o);return}
  const tmp=file+'.'+process.pid+'.tmp'
  writeFileSync(tmp,JSON.stringify(o),{flag:'wx'})
  renameSync(tmp,file)
}
export function summary(pairs){
  const wins=pairs.map(pair=>pair.map(t=>+(t.data.result.winner===0)))
  const counts=actions.map((_,i)=>wins.reduce((a,x)=>a+x[i],0))
  const included=actions.map((_,i)=>pairs.filter(p=>p[0].prediction.admitted[i]).length)
  const n=pairs.length
  return {n,actions,counts,q:counts.map(c=>c/n),included,
    v:pairs[0][0].prediction.value,delta:(counts[0]-counts[1])/n,
    attackOnly:wins.filter(([a,b])=>a&&!b).length,levelOnly:wins.filter(([a,b])=>!a&&b).length,
    timeouts:actions.map((_,i)=>pairs.filter(p=>p[i].data.result.reason==='timeout').length)}
}
export function run(weights,initial,source,out,n){
  assert.ok(Number.isInteger(n)&&n>0&&n<=256)
  const m=mapAt(93),rt=runtime()
  try{
    const origin=get(source),net=network(get(weights))
    eq([origin.meta.mode,origin.meta.j,origin.meta.start,origin.meta.cap],['ppo',93,40,48])
    check(rt,m,origin.data)
    eq(sha(JSON.stringify(get(initial))),origin.meta.weights)
    eq(branch(rt,m,network(get(initial)),origin,origin.meta.seed,null).data,origin.data)
    const key=sha(readFileSync(weights))
    const version=sha(readFileSync(new URL(import.meta.url)))
    const home=join(out,'q-'+version.slice(0,12)+'-'+key.slice(0,12))
    mkdirSync(home,{recursive:true})
    const plan={version,key,model:key,archive:origin.data.hash,actions,j:93,prefix:209,firstSeed:710701,split:'search'}
    keep(join(home,'plan.json'),plan)
    const pairs=[]
    for(let i=0;i<n;i++){
      if(existsSync(join(out,'STOP')))return
      const seed=plan.firstSeed+i
      const pair=actions.map((a,k)=>{
        const file=join(home,i+'-'+k+'.json')
        const row=existsSync(file)?get(file):{seed,key,...branch(rt,m,net,origin,seed,a)}
        eq([row.seed,row.key,row.prediction.action,row.data.trace[209]],[seed,key,a,[0,7,a]])
        eq(row.data.trace.slice(0,209),origin.data.trace.slice(0,209))
        check(rt,m,row.data)
        keep(file,row)
        return row
      })
      eq(pair[0].prediction.sampled,pair[1].prediction.sampled)
      eq(pair[0].prediction.value,pair[1].prediction.value)
      pairs.push(pair)
      console.log(JSON.stringify(summary(pairs)))
    }
    keep(join(home,'summary-'+n+'.json'),summary(pairs))
  }finally{rt.close()}
}
if(import.meta.main){
  const [weights,initial,source,out,n]=process.argv.slice(2)
  run(resolve(weights),resolve(initial),resolve(source),resolve(out),Number(n))
}
