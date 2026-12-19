// Mechanism check only. Preserve elimination and action rules, but let
// seat zero continue with the same actor after losing its leader. Seat
// one retains the ordinary automatic remnant controller. Never use as
// training samples, official results, or a substitute for native Q.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,renameSync,mkdirSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {forkPlayer} from './mistvale-rl-q.mjs'
import {mapAt,check} from './mistvale-rl-arena.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {network,player} from './mistvale-rl-actor.mjs'
const sha=x=>createHash('sha256').update(x).digest('hex')
const read=p=>JSON.parse(readFileSync(p))
const eq=assert.deepEqual

export function follow(rt,m,net,reference){
  const {M,mask}=rt,g=open(m.config),trace=[]
  const {seed}=reference
  const forced=[],handover=[],hasLord=s=>s.units.some(u=>!u.side&&u.type==='leader')
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(combat,reference.data.combat)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    for(const [k,r,a] of reference.data.trace.slice(0,209)){
      eq([g.side,g.s.round],[k,r])
      assert.ok(g.act(a));trace.push([k,r,a])
    }
    const hp=()=>[1,9].map(id=>g.s.units.find(u=>u.id===id)?.hp??0)
    const before=hp()
    const players=m.seats.map(k=>{
      const draw=(seed+Math.imul(k+1,0x9e3779b9))>>>0
      return mask.wrap(k?player(M,net,{seed:draw,cap:48,onLimit:r=>forced.push([1,r])}):
        forkPlayer(M,net,draw,reference.prediction.action,t=>eq(t,reference.prediction)))
    })
    let after
    while(g.s.phase==='playing'){
      const k=g.side,initial=g.view()
      let orphan=!hasLord(initial)
      let driver=k&&orphan?remnant():players[k](initial)
      if(orphan){
        g.remnantTurns[k]++
        handover.push([k,trace.length])
      }
      for(let i=0;;i++){
        assert.ok(i<512)
        const v=i?g.view():initial,a=driver.next(v)
        trace.push([k,v.round,a])
        assert.ok(g.act(a))
        if(trace.length===210)after=hp()
        if(g.s.phase!=='playing'||k!==g.side||a.kind==='end')break
        if(!orphan&&!hasLord(g.s)){
          orphan=true
          g.remnantTurns[k]++
          handover.push([k,trace.length])
          if(k)driver=remnant()
        }
      }
    }
    // remnantTurns counts leaderless turns for replay. The recorded
    // controller marks which seat actually uses the remnant player.
    const data={combat,trace,result:g.result(),hash:traceHash(trace)}
    check(rt,m,data)
    const stop=handover.find(t=>t[0]===0)?.[1]??trace.length
    eq(trace.slice(0,stop),reference.data.trace.slice(0,stop))
    return {data,before,after,forced,handover,controllers:['policy','remnant']}
  }finally{g.dispose()}
}
function run(model,q,n){
  const plan=read(join(q,'plan.json'))
  eq(plan.key,sha(readFileSync(model)))
  eq([plan.j,plan.prefix],[93,209])
  const dir=join(q,'ablate-'+sha(readFileSync(new URL(import.meta.url))).slice(0,16))
  mkdirSync(dir,{recursive:true})
  const m=mapAt(93),rt=runtime(),net=network(read(model))
  try{
    for(let i=0;i<n;i++)for(const k of [0,1]){
      const source=read(join(q,i+'-'+k+'.json')),file=join(dir,i+'-'+k+'.json')
      check(rt,m,source.data)
      eq([source.key,source.seed,source.prediction.action],[plan.key,plan.firstSeed+i,plan.actions[k]])
      const row=existsSync(file)?read(file):{prior:source.data.hash,seed:source.seed,...follow(rt,m,net,source)}
      eq([row.prior,row.seed],[source.data.hash,source.seed])
      check(rt,m,row.data)
      if(!existsSync(file)){
        const tmp=file+'.'+process.pid+'.tmp'
        writeFileSync(tmp,JSON.stringify(row),{flag:'wx'})
        renameSync(tmp,file)
      }
      console.log(i,k,row.before,row.after,'native',source.data.result.winner,
        'policy',row.data.result.winner,row.data.result.reason,row.data.trace.length)
    }
  }finally{rt.close()}
}
if(import.meta.main)run(resolve(process.argv[2]),resolve(process.argv[3]),Number(process.argv[4]))
