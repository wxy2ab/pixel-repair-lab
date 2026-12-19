// Clear the home approach once the opposing commander has gone down.
// Only explored paths and the public leader spawns inform the diversion.
import {isMainThread} from 'node:worker_threads'
import {benchmark} from './mistvale-evolution-inlet-tandem-fog-control.mjs'
import {pursuit} from './mistvale-evolution-inlet-tandem-fog-train.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'

export function relocate(M,ctx,base,create,q){
  const P=masked(visible(M)),{move,craft,item}=P.v11Orders,d=P.distance
  const chase=pursuit(M,ctx,base,create,{...q,escape:false})
  let mark,fell,home,safe,origin
  return live=>{
    let turn,steps=0,spent=false,moved=false,done=false
    const note=(a,v)=>{
      ctx.notify({stage:'tandem',round:v.round,mode:q.name,action:a,why:'leave-home'})
      return a
    }
    return {next(v=live){
      const s=P.v4Visible(v)
      if(mark){
        if(!s.units.some(u=>u.id===mark.id&&u.hp>0)&&(!s.fog||P.explored(s,mark))){
          const spawn=P.mapOf(s).spawns.filter(u=>u.type==='leader')
          home=spawn.find(u=>!u.side)
          safe=spawn.find(u=>u.side===mark.side)
          fell=v.round
        }
        mark=null
      }
      if(!done&&fell&&v.round===fell+1&&home&&safe&&steps++<18){
        const c=P.v7Context(s),l=c.chief
        if(l&&!l.acted){
          origin??={x:l.x,y:l.y,z:0}
          if(!moved&&l.mp){
            const value=p=>{
              const danger=Math.min(12,...c.foes.map(z=>d(p,z)-2*c.range.get(z).mp-c.range.get(z).reach))
              const off=d(p,home),depth=d(origin,p)
              return off+depth*.5-d(p,safe)*q.pull+danger*1.1+.035*P.evasion(s,{...l,x:p.x,y:p.y})
            }
            const best=P.moves(v,l.id,true).filter(p=>!p.z&&p.path?.length&&p.path.every(t=>!s.fog||P.explored(s,t)))
              .sort((a,b)=>value(b)-value(a))[0]
            moved=true
            if(best&&value(best)>value(l))return note(move(l,best),v)
          }
          if(moved&&!spent&&q.refill){
            const use=P.usable(s,l,'elixir'),a=use?item(l,'elixir','use'):!s.bag.elixir&&craft(s,'elixir')
            if(a){
              if(use){moved=false;spent=true}
              return note(a,v)
            }
          }
          const pool=s.commands?.[0]
          if(q.ward&&!pool?.used&&pool?.points>=P.commandTypes.ward.cost&&P.recipients(s,l.id,'ward').length)
            return note({kind:'order',id:l.id,order:'ward'},v)
        }
        done=true
      }
      turn??=chase(v)
      const a=turn.next(v)
      if(!fell&&a.kind==='attack')mark=s.units.find(u=>u.side&&u.id===a.target&&u.type==='leader')
      return a
    }}
  }
}
const choices=[]
for(const pull of [1.8,4,-.65])for(const refill of [true,false])for(const ward of [false,true])
  choices.push({name:'haven-'+(choices.length+1),arc:1,axis:-1,radius:4,branch:2,pull,refill,ward})
const run=benchmark(new URL(import.meta.url),choices,relocate)
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
