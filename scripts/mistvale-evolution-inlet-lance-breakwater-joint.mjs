// Browser-compatible second decision. Only a surviving, unmodified base
// prefix can reach this router. No forecast is allowed to inspect a result.
import {arms,observer,controller} from './mistvale-evolution-inlet-contact-policy.mjs'
import {input,dot} from './mistvale-evolution-inlet-lance-breakwater-policy.mjs'
export const variants=['keep','local','full','conditional','joint','cautious','agree']
export const actions=x=>x.early&&x.flags[0]==='0'?arms:arms.slice(0,2)
export const clip=p=>Math.max(0,Math.min(1,p))
export function features(view,x){
  const {now:t}=view
  const balance=(x.own-x.visible)/(x.own+x.visible+1)
  const pressure=x.exposure/(1+x.screen+x.healer)
  const local=[+(x.players===2),+(x.players===4),+(x.flags[0]==='1'),+(x.fog==='all'),+(x.fog==='off'),
    x.actions,x.early,x.round,x.own,x.visible,x.fronts,x.leader,x.exposure,x.screen,x.healer,
    x.ranged,x.ready,x.volley,x.againstLord,x.threat,x.boost,Math.min(x.ratio,4),x.counter,
    x.order,x.distance,balance,pressure,+!x.visible,+!x.exposure,+(x.ready>=2),+(x.ratio>=1),
    x.ranged/(1+x.own),x.own/(1+x.round),x.visible/(1+x.round),Math.min(x.ratio,2)*x.boost,
    x.exposure*(1-x.leader),x.threat*x.exposure,balance*x.ready,balance*x.volley,
    +(x.players===2)*x.ready,+(x.players===4)*pressure]
  const full=[...local,...input(view,'base'),
    (x.own-t.army_n)/Math.max(1,x.round-5),(x.visible-t.enemy_n)/Math.max(1,x.round-5),
    x.own/(1+t.army_n),x.visible/(1+t.enemy_n),x.screen-t.army_front,
    x.ranged-t.army_ranged,x.own-t.army_n,x.fronts*t.shop_income,
    balance*t.terrain_goodMeeting,pressure*t.contactCover]
  if(!full.every(Number.isFinite))throw Error('Invalid contact observation')
  return {local,full}
}
export function vector(stats,x){
  if(stats.mean.length!==x.length)throw Error('Invalid input width')
  return [1,...x.map((v,j)=>Math.max(-3,Math.min(3,(v-stats.mean[j])*stats.scale[j])))]
}
export function decide(model,view,x){
  const q=features(view,x),g=head=>vector(model[head],q[head])
  const z=g('full'),v=g('local')
  const raw=(k,a)=>dot(model.full.w[k][a],z)
  const win=clip(dot(model.full.w.parent,z))
  const choices=actions(x)
  const values=choices.map(a=>{
    const local=dot(model.local.w.direct[a],v),full=raw('direct',a)
    const rescue=clip(raw('rescue',a)),loss=clip(raw('loss',a))
    const conditional=(1-win)*rescue-win*loss
    const joint=.35*local+.35*full+.30*conditional
    return {a,local,full,conditional,joint,cautious:joint-.05,polish:raw('polish',a),rescue,loss}
  })
  const best=k=>values.reduce((b,t)=>t[k]>b[k]?t:b)
  const route=k=>best(k)[k]>.02?best(k).a:'base'
  const routes={keep:'base'}
  for(const k of ['local','full','conditional','joint','cautious'])routes[k]=route(k)
  routes.agree=routes.local===routes.full&&routes.full===routes.conditional?routes.full:'base'
  return {routes,win,values,search:{rescue:best('rescue').a,polish:best('polish').a,live:best('joint').a}}
}
// Build from a public turn and an ordinary Harbor parent. Continue probing
// until the first contact. If that opportunity occurred before the end of
// R5 or along another economic branch, keep the parent for the whole game.
export function atContact(build,model){
  return (M,ctx,base,record)=>{
    let view=null,done=false,active
    const see=observer(M)
    const parent=build(M,ctx,base,e=>{
      if(e.window==='delay'&&e.arm==='base'&&e.c.goal==='leaders'&&e.now&&e.x)
        view={c:e.c,x:e.x,now:e.now}
      record(e)
    })
    return v=>{
      if(active)return active(v)
      if(!done&&v.config.victory==='leaders'&&v.config.townLimits?.actions){
        if(v.round>5&&!view)done=true
        if(!done){
          const t=see(v)
          if(t){
            done=true
            if(v.round>5&&view){
              const {routes}=decide(model,view,t.x),a=routes[model.pick]
              if(!a)throw Error('Missing gate')
              record({stage:'breakwater-contact',round:v.round,x:t.x,arm:a})
              if(a!=='base'){
                active=controller(a)(M,ctx,base,record)
                return active(v)
              }
            }
          }
        }
      }
      return parent(v)
    }
  }
}
