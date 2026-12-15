// V13.2 keeps the V13.1 economy and attack controller, and prices position
// changes on a short beam. No live action is issued during lookahead.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d,stats}=M
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})
  const legal=(s,p)=>!s.fog||M.explored(s,p)&&p.path.every(q=>M.explored(s,q))
  const active=u=>!u.side&&u.type!=='leader'&&!u.acted&&u.mp>0&&!u.guard
  const near=(p,list)=>M.v11Orders.near(p,list)
  const priority=(a,b)=>b.order-a.order
  function prize(s,p){
    const map=M.mapOf(s),key=M.villageKey(p)
    if(map.tiles[p.y][p.x]==='v'&&s.villages[key]!==0)return 8
    if(map.economy?.sources.some((v,i)=>s.eco.owners[i]!==0&&!d(p,v)))return 6
    if(s.eco?.caches.some(v=>!d(v,p)))return 5
    return 0
  }
  // The quick ordering is only used to bound the set of alternatives.
  // The expensive comparison includes the actual weapon exchange.
  function candidates(live,s,field,actor,chief,baseline){
    const r=stats(actor),start=d(actor,chief),choices=[]
    for(const p of M.moves(live,actor.id,true)){
      if(!legal(s,p)||M.wildAt?.(s,p)||M.defensePreview?.(s,actor,p))continue
      const radius=d(p,chief)
      if(!baseline&&start<=1&&!actor.branch&&s.round<9)continue
      if(!baseline&&radius<=1&&start>1)continue
      if(baseline&&(d(p,baseline)>2||d(p,actor)+1<d(actor,baseline)))continue
      const cover=M.terrainInfo(s,p.x,p.y,actor,p.z??0,r).defense
      let lane=0
      for(const {steps} of field.routes)for(const step of steps){
        const gap=d(step,p)
        if(gap>r.reach)continue
        lane+=step.weight*(gap?8+Math.min(3,gap):5+step.choke*10)/(step.turn===2?1.6:1)
      }
      if(!lane)continue
      const reward=prize(s,p),cost=baseline?1.25*d(baseline,p):1.1+.12*p.cost
      const q=reward-cost
      choices.push({actor,p,a:move(actor,p),q,order:q+lane+.085*(cover-35)})
    }
    return choices.sort(priority).slice(0,3)
  }
  function plan(live,{search=true,weight=.66,baseline=null,routes}={}){
    const s=M.v4Visible(live)
    if(s.phase!=='playing'||s.side||s.round>=M.mapOf(s).limit)return
    const chief=s.units.find(u=>!u.side&&u.type==='leader')
    const idle=s.units.filter(u=>active(u)&&(!baseline||u.id===baseline.id))
    if(!chief||!idle.length)return
    const foes=s.units.filter(v=>v.side&&near(v,idle)<=stats(v).mp*2+stats(v).reach+7)
    if(!foes.length)return
    if(baseline&&(!M.explored(s,baseline)||prize(s,baseline)||foes.some(v=>d(v,baseline)<=stats(idle[0]).reach)))return
    const field=M.v132Field(s,{routes,foes,maxFoes:3,maxSteps:4})
    const cells=field.routes.flatMap(r=>r.steps)
    if(!cells.length)return
    const score=u=>near(u,cells)-stats(u).reach-.4*u.mp
    const units=idle.filter(u=>near(u,cells)<=u.mp+stats(u).reach)
      .sort((a,b)=>score(a)-score(b)).slice(0,search?4:2)
    const shortlist=units.map(u=>candidates(live,s,field,u,chief,baseline)).filter(a=>a.length)
    if(!shortlist.length)return
    const before=field.score(baseline?[baseline]:[])
    const singles=[]
    function assess(list){
      const moves=list.map(t=>t.a)
      const immediate=list.reduce((n,t)=>n+t.q,0)
      const after=field.score(moves)
      const q=M.v132Value.shape(immediate,before.value,after.value,{weight})
      return {moves,q,immediate,before,after,pair:moves.length>1}
    }
    for(const set of shortlist)for(const t of set.slice(0,search?3:2)){
      const trial=assess([t])
      singles.push({t,trial,order:trial.q})
    }
    singles.sort(priority)
    let best=singles[0].trial
    // Keep a complementary move even when its standalone return is small.
    if(search&&!baseline)for(const left of singles.slice(0,2)){
      for(const right of singles.filter(r=>r.t.actor!==left.t.actor).slice(0,3)){
        if(!d(left.t.p,right.t.p)||right.t.p.path.some(p=>!d(p,left.t.p)))continue
        const pair=assess([left.t,right.t])
        if(pair.q>best.q+.45)best=pair
      }
    }
    return {...best,alternatives:singles.slice(0,3).map(c=>c.trial)}
  }
  M.v132Plan=plan
  // A static firing lane can be a trap: the enemy moves first. On small,
  // fully observed fronts resolve a deterministic reply and return volley.
  // Keep combat RNG, fog and the real activation completely out of the fork.
  function continuation(s,moves,targets,front){
    const v={...s,config:s.config?{...s.config}:undefined,units:s.units.map(u=>({...u}))}
    for(const p of moves)Object.assign(v.units.find(t=>t.id===p.id),{x:p.x,y:p.y,z:p.z})
    let balance=0
    for(const side of [...targets,0]){
      v.side=side
      if(!side)v.round++
      const goal=v.units.find(u=>!u.side&&u.type==='leader')
      if(!goal)return -200
      const order=v.units.filter(u=>u.side===side&&u.type!=='leader'&&!u.guard&&(!front||front.has(u.id)))
      for(const u of order){
        if(!v.units.includes(u))continue
        u.mp=stats(u).mp
        u.acted=false
        const e=M.v13Search.lanes(v,v,side,false,u.id).sort((a,b)=>b.value-a.value)[0]
        if(e){
          const target=e.v
          const hit=Math.min(e.dealt,target.hp),cost=Math.min(e.taken,u.hp)
          if(!target.side||!side){
            const price=target.type==='leader'?2:1
            balance+=(side?-1:1)*(hit*price-cost)
          }
          u.x=e.p.x;u.y=e.p.y
          target.hp-=hit;u.hp-=cost
          if(e.kill>=.6||target.hp<=0)v.units.splice(v.units.indexOf(target),1)
          if(e.loss>=.6||u.hp<=0)v.units.splice(v.units.indexOf(u),1)
        }else if(side){
          const dist=M.distanceTo(v,u,[goal])
          const p=M.moves(v,u.id,true,true).sort((a,b)=>dist(a)-dist(b)||d(a,goal)-d(b,goal))[0]
          if(p&&dist(p)<dist(u)){u.x=p.x;u.y=p.y}
        }
        u.acted=true
      }
    }
    return balance
  }
  M.v132Prepare=(live,search=true,local=false)=>{
    const s=M.v4Visible(live)
    if(s.fog||s.side||(!local&&s.units.length>16)||s.round+1>=M.mapOf(s).limit)return
    const own=s.units.filter(active)
    let foes=s.units.filter(u=>u.side&&u.type!=='leader'),front
    if(local){
      // Distant armies still block paths and provide auras. Simulate only
      // units close enough to take part in this exchange, or abstain if the
      // local battle itself is too large for a short search.
      foes=foes.filter(v=>near(v,own)<=stats(v).mp+stats(v).reach+5)
      if(!foes.length||foes.length>6)return
      const allies=s.units.filter(u=>!u.side&&u.type!=='leader'&&near(u,foes)<=stats(u).mp+stats(u).reach+5)
      if(allies.length>9||!own.some(u=>allies.includes(u)))return
      front=new Set([...allies,...foes].map(u=>u.id))
    }
    if(!own.length||!foes.length||foes.length>6)return
    if(!foes.some(v=>near(v,own)<=stats(v).mp+stats(v).reach+5))return
    if(M.v13Search.lanes(s,live).length)return
    const t=plan(live,{search})
    if(!t||t.q<=0)return
    const sides=[...new Set(foes.map(v=>v.side))].sort((a,b)=>a-b)
    const base=continuation(s,[],sides,front)
    let best
    for(const option of [t,...t.alternatives]){
      if((option!==t&&option.moves===t.moves)||option.q<=0)continue
      if(front&&option.moves.some(m=>!front.has(m.id)))continue
      const gain=continuation(s,option.moves,sides,front)-base
      const q=.14*option.q+.86*gain
      if(gain>3&&(!best||q>best.q))best={...option,q,gain}
    }
    return best
  }
  // An opponent need not follow the original route. Price a diversion
  // against the proposed formation, with one reply per visible adversary.
  function diversion(s,moves,hold=false){
    const view={...s}
    const targets=[]
    view.units=s.units.map(u=>{
      const p=moves.find(a=>a.id===u.id)
      if(!p)return u
      const placed=hold?u:{...u,x:p.x,y:p.y,z:p.z}
      targets.push(placed)
      return placed
    })
    const foes=s.units.filter(v=>v.side&&near(v,targets)<=stats(v).mp+stats(v).reach)
    if(!foes.length)return 0
    const {routes}=M.v132Routes(view,{foes,goals:targets,maxFoes:4,maxSteps:4,horizon:1})
    const field=M.v132Field(view,{routes})
    const risk=field.score()
    return Math.max(0,risk.exposure-.55*risk.reply)
  }
  M.v132Diversion=diversion
  function watch(live,search,redirect){
    const s=M.v4Visible(live),chief=s.units.find(u=>!u.side&&u.type==='leader')
    if(!chief||!s.units.some(v=>v.side&&d(chief,v)<=stats(v).mp*2+stats(v).reach+1))return
    const t=plan(live,{search,weight:.6})
    if(!t||t.q<3||t.moves.some(p=>d(p,chief)>8))return
    const risk=redirect?diversion(s,t.moves)-diversion(s,t.moves,true):0
    t.q-=.85*Math.max(0,risk)
    if(t.q>=3&&risk<=4&&t.after.exposure<=t.before.exposure+4)return t
  }
  function volley(live,search,redirect){
    const s=M.v4Visible(live),chief=s.units.find(u=>!u.side&&u.type==='leader')
    if(!chief||!s.units.some(u=>u.side))return
    const edges=M.v13Search.lanes(s,live).filter(e=>e.u!==chief&&
      e.value>1&&e.loss<.16&&(!s.fog||M.explored(s,e.p)))
    if(!edges.length)return
    const leaders=M.mapOf(s).rules.victory==='leaders'
    const field=M.v132Field(s,{maxFoes:3,maxSteps:3})
    const before=field.score().value
    let best
    // Do not spend an extra turn staging if a lethal shot is available.
    for(const e of edges.sort((a,b)=>b.value-a.value).slice(0,search?6:1)){
      const {u,p,v,index}=e
      const fire={kind:'attack',id:u.id,target:v.id,attack:index}
      const moves=p===u?[]:[move(u,p)]
      if(moves.length&&s.fog&&!M.moves(live,u.id,true).some(q=>!d(p,q)&&legal(s,q)))continue
      const critical=v.type==='leader'&&leaders
      const after=moves.length?field.score(moves).value:before
      const q=e.value+M.v132Value.shape(0,before,after,{weight:.35})+
        (critical?e.kill*60:0)+(d(v,chief)<=stats(v).reach+stats(v).mp?4:0)
      if(!best||q>best.q)best={q,moves,fire,critical,pair:false}
    }
    if(!best)return
    if(redirect&&best.moves.length&&!best.critical){
      best.q-=.55*Math.max(0,diversion(s,best.moves)-diversion(s,best.moves,true))
    }
    if(best.q>=4)return best
  }
  // Keep the original firing order feasible. In particular a more valuable
  // hill cannot cost a melee attack that is already scheduled for this unit.
  function lane(live,a,search,conservative,tempo=false){
    const s=M.v4Visible(live),u=s.units.find(v=>!v.side&&v.id===a.id)
    if(!u||!active(u)||!M.explored(s,a)||prize(s,a))return
    const r=stats(u),enemy=s.units.filter(v=>v.side&&M.inReach(s,a,v,r.reach))
    if(!enemy.length)return
    const aim=enemy.map(v=>({v,reach:Math.min(...r.attacks.filter(w=>w.reach>=d(a,v)).map(w=>w.reach))}))
    const legalMoves=M.moves(live,u.id,true)
    const from=legalMoves.find(p=>!d(p,a))
    if(tempo&&(!from||!legal(s,from)||M.mapOf(s).limit-s.round<=5))return
    const fronts=s.units.filter(v=>v.side&&v.type==='leader')
    const progress=fronts.length?fronts:enemy
    const cells=legalMoves.filter(p=>d(p,a)>0&&d(p,a)<=3&&legal(s,p)&&
      (!tempo||p.cost<=from.cost&&near(p,progress)<=near(a,progress))&&
      aim.every(t=>M.inReach(s,p,t.v,t.reach))&&!M.defensePreview?.(s,u,p)&&!M.wildAt?.(s,p))
    if(!cells.length)return
    const chief=s.units.find(v=>!v.side&&v.type==='leader')
    const risks=s.units.filter(v=>v.side&&d(v,a)<=stats(v).mp+stats(v).reach+3).map(v=>({v,r:stats(v)}))
    const heuristic=p=>{
      const cover=M.terrainInfo(s,p.x,p.y,u,0,r).defense
      const exposed=risks.reduce((n,t)=>n+Number(d(p,t.v)<=t.r.mp+t.r.reach),0)
      return cover*.17+(M.mapOf(s).tiles[p.y][p.x]==='h'?3:0)+prize(s,p)
        -exposed*2.5-d(a,p)-near(p,enemy)*1.7
    }
    const choices=cells.map(p=>({p,order:heuristic(p)})).sort(priority).slice(0,search?3:1)
    const allowed=aim.flatMap(({v})=>r.attacks.filter(w=>w.reach>=d(a,v)).map(w=>({v,w})))
    const benefit=p=>{
      const at={...u,x:p.x,y:p.y,z:p.z??0}
      return allowed.map(({v,w})=>{
        const f=M.forecast(s,at,v,w)
        return Math.min(v.hp,M.expected(f.attacker))*(v.type==='leader'?2:1)-M.expected(f.defender)
      })
    }
    const original=benefit(a)
    // A foe likely to disappear on this shot should not be the reason
    // to sacrifice a better position against the next wave.
    const survivors=tempo?s.units.filter(v=>v.side&&!allowed.some(({v:t,w})=>t===v&&
      M.expected(M.forecast(s,{...u,x:a.x,y:a.y},v,w).attacker)>=.95*v.hp)):undefined
    const field=M.v132Field(s,{foes:survivors,maxFoes:3,maxSteps:3})
    const before=field.score([a])
    let best
    for(const {p} of choices){
      if(chief&&d(a,chief)===1&&d(p,chief)>2&&near(chief,enemy)<5)continue
      const gain=benefit(p).map((x,i)=>x-original[i])
      if(Math.min(...gain)<-.5)continue
      const immediate=Math.min(...gain)+prize(s,p)-.5*d(a,p)+(tempo?.45*(from.cost-p.cost):0)
      const moves=[move(u,p)],after=field.score(moves)
      const q=M.v132Value.shape(immediate,before.value,after.value,{weight:.5})
      if(!best||q>best.q)best={q,immediate,moves,before,after,pair:false}
    }
    if(!best||best.q<2)return
    const risk=diversion(s,best.moves)-diversion(s,[a])
    best.q-=.65*Math.max(0,risk)
    if(best.q>=(conservative?5:2)&&(!conservative||risk<=1))return best
  }
  M.v132Names=Object.freeze(['prior','ambush','advance','guard','watch','reply','combined','counter','lane','cover','tempo','reserve','post'])
  M.v132Model=Object.freeze({version:'13.2',prior:M.v131Model,weights:M.v132Weights})
  M.v132Pick=(s,weights=M.v132Weights)=>{
    const x=M.v131Context(s)
    return weights.cells[weights.keys?.map(i=>x[i]).join('/')]??weights.default
  }
  M.v132Turn=(s,model=M.v132Model,search=true,running)=>{
    if(!model||running&&!running())return running?Promise.resolve(null):null
    const driver=M.v131Turn(s,model.prior,search)
    if(!driver)return running?Promise.resolve(null):null
    const mode=model.force??M.v132Pick(s,model.weights),index=M.v132Names.indexOf(mode)
    if(index<0)throw Error('Unknown V13.2 plan')
    const round=s.round
    let stage=0,second=null,attempts=0,pending,shots=0,cleanup=false
    function next(live=s){
      if(running&&!running()||live.phase!=='playing'||live.side||live.round!==round)return null
      if(mode==='prior')return driver.next(live)
      if(stage){
        const a=second
        second=null
        if(a&&M.moves(live,a.id,true).some(p=>!d(a,p)&&legal(live,p)))return a
        return {kind:'end'}
      }
      if(pending){
        const shot=pending
        pending=null
        if(M.preview(M.v4Visible(live),shot.id,shot.target,shot.attack))return shot
      }
      const a=cleanup?{kind:'end'}:driver.next(live)
      if(['lane','cover','tempo','reserve','post'].includes(mode)){
        if(a?.kind==='end'&&(!model.force||mode==='post')){
          const t=M.v132Prepare(live,search,mode==='post'||!!model.weights.local)
          if(t){
            stage=1
            second=t.moves[1]
            model.track?.(t)
            return t.moves[0]
          }
        }
        if(mode!=='post'&&a?.kind==='move'&&attempts<4){
          const t=lane(live,a,search,mode==='cover'||mode==='reserve',mode==='tempo'||mode==='reserve')
          if(t){attempts++;model.track?.(t);return t.moves[0]}
        }
        return a
      }
      const redirect=mode==='advance'&&a?.kind==='move'&&attempts<2
      if(!redirect&&a?.kind!=='end')return a
      if(['watch','reply','combined','counter'].includes(mode)){
        cleanup=true
        if(mode!=='watch'&&shots++<3){
          const t=volley(live,search,mode!=='combined')
          if(t){
            model.track?.(t)
            if(!t.moves.length)return t.fire
            pending=t.fire
            return t.moves[0]
          }
        }
        if(mode==='reply'||!live.units.some(active))return a
        const t=watch(live,search,mode!=='combined')
        if(!t)return a
        stage=1
        second=t.moves[1]
        model.track?.(t)
        return t.moves[0]
      }
      if(!live.units.some(active))return a
      if(redirect)attempts++
      const t=plan(live,{search,baseline:redirect?a:null,weight:mode==='guard'?.36:.72})
      if(!t||t.q<(mode==='guard'?5:redirect?3:2)||mode==='guard'&&t.after.exposure>t.before.exposure+1)return a
      if(!redirect){stage=1;second=t.moves[1]}
      model.track?.(t)
      return t.moves[0]
    }
    const turn={...driver,index,plan:{name:mode},next}
    return running?Promise.resolve(turn):turn
  }
})()
