// Public inputs that the league adds to the sealed encoder
// (mistvale-rl-menu.mjs), by named set. A policy file names its set in
// `features`. A file without that field is a sealed network: it keeps the
// sealed inputs and still loads in the browser actor.
//
// Set `plus` appends columns to the state and to every action row. Round 2
// showed which commands of v13.12 the sealed inputs cannot tell apart: where a
// unit moves, which unit acts next, and what follows what within a turn. The
// added columns describe
//   - the previous command of the turn and the kinds that are legal now;
//   - the acting unit among the units that can still act;
//   - a destination among the legal destinations of its unit: what it gains
//     towards visible foes, enemy leaders, enemy keeps and open villages, in
//     a straight line and along the cheapest route over explored ground;
//   - the exchange an attack starts, and the best one a move opens, as the
//     engine forecasts it for the player (M.forecast, M.exchangeOdds).
// Everything is read from the masked view of the acting seat and from its own
// legal menu. The sealed encoder uses neither the path, the cost nor the
// order that the engine attaches to a destination, because in fog each can
// reflect unseen terrain. That still holds here. The routes of this file are
// computed from the terrain of explored cells alone and never enter a cell
// the seat has not explored.
import {kinds} from './mistvale-rl-menu.mjs'
import {tileFields} from './mistvale-rl-observe.mjs'
import {S as S0,A as A0,network as sealed} from './mistvale-rl-actor.mjs'

const tile=Object.fromEntries(tileFields.map((k,i)=>[k,i]))
const kindAt=new Map(kinds.map((k,i)=>[k,i]))
const clamp=(x,low=-1,high=1)=>Math.max(low,Math.min(high,x))
const FAR=99

export const stateFields=Object.freeze([
  'first',...kinds.map(k=>'after_'+k),...kinds.map(k=>'legal_'+k),
  'movers','unmoved','attackers','strikers','moved','followAttack','followMove','bestExchange'])
export const actionFields=Object.freeze([
  // The previous command of the turn.
  'sameActor','sameKind','sameOp','sameType','sameTarget',
  // The acting unit among the units that can still act.
  'unit','unitFoe','unitLeader','unitRank','unitAttacks','unitStrikes','unitCells','unitBest','unitBestRank',
  'unitFirst',
  // A destination among the legal destinations of its unit.
  'stepShare','fullStep','foeGain','foeRank','foeBest','leaderGain','leaderRank','leaderBest',
  'keepGain','keepRank','keepBest','villageGain','villageBest','captures','homeGain','reach','leaderReach','cover',
  // The same destination by the cheapest route of its unit over explored ground.
  ...['Foe','Leader','Keep','Village'].flatMap(k=>['route'+k+'Gain','route'+k+'Rank','route'+k+'Best']),
  // The exchange an attack starts, or the best one a destination opens.
  'exchange','dealt','kill','taken','loss','free','pressure','chief','urgent','score','scoreBest','scoreRank',
  'scoreGain',
  // What a town command costs and leaves.
  'goldChange','goldLeft','goodsChange','stock','slack','price',
  // The unit a recruitment adds.
  'recruitCost','recruitHp','recruitMp','recruitReach','recruitPower'])
const col=Object.fromEntries(actionFields.map((k,i)=>[k,i]))

export const sets=Object.freeze({
  base:Object.freeze({S:S0,A:A0}),
  plus:Object.freeze({S:S0+stateFields.length,A:A0+actionFields.length})
})

// Time and forecasts spent on the added columns since the last reset. The worker reports them per game.
export const meter={ms:0,duels:0,failed:0}

// The loader of the league. A sealed file goes through the sealed loader.
export function network(model){
  const name=model.features??'base',set=sets[name]
  if(!set)throw Error('Unknown feature set '+name)
  if(name==='base')return Object.assign(sealed(model),{S:S0,A:A0,features:name})
  const {hidden:H,action:D}=model
  if(model.s!==set.S||model.a!==set.A||model.format!==1||!Number.isInteger(H)||!Number.isInteger(D))
    throw Error('RL schema')
  const weights={}
  for(const [k,size] of Object.entries({W:set.S*H,R:H*H,K:(H+1)*D,F:set.A*D,V:H+1})){
    const x=Float32Array.from(model.weights[k])
    if(x.length!==size||!x.every(Number.isFinite))throw Error('RL weights '+k)
    weights[k]=x
  }
  return {H,D,...weights,S:set.S,A:set.A,features:name}
}

// Share of the sorted values that are strictly smaller: 0 for the smallest.
function below(sorted,x){
  let low=0,high=sorted.length
  while(low<high){
    const mid=(low+high)>>1
    if(sorted[mid]<x)low=mid+1
    else high=mid
  }
  return sorted.length>1?low/(sorted.length-1):0
}
const cellKey=p=>p.x+512*p.y+262144*(p.z??0)

// Cheapest routes over explored ground. A field gives, for every explored cell, what it costs one way of moving
// to walk from that cell to the nearest of a set of goals. It follows the engine's own reverse field (routes() in
// games/mistvale/engine.js), which the scripts march by: a step costs what the entered cell costs, a goal that
// cannot be entered costs one step, the units on the way are ignored, and a cell on which the unit cannot rest (a
// ford, the cell of a wild unit) is passed only if the whole crossing and its landing fit one turn. Unlike the
// engine's field, it never enters a cell the seat has not explored. A guard's post and the portals between layers
// are left out: the fields cover the ground layer.
//
// `memo` belongs to one seat for one game. The cost of a cell is read from M.terrainInfo once per way of moving
// and kept, and a field is kept until its goals, the explored ground or the wild units change. A cost can change
// during a game (a hero that opens the woods around it, a domain, the tide). So at every new turn, and whenever
// an own hero has moved or a domain has changed, the kept costs of a way are read again before they are used, and
// a difference drops the fields of that way.
const goalKinds=['Foe','Leader','Keep','Village']
export function atlas(M,w,h,memo){
  const a=memo.routes
  if(a&&a.w===w&&a.h===h)return a
  const next=new Int32Array(w*h*6).fill(-1)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const list=M.neighbors(x,y,0)
    for(let k=0;k<6&&k<list.length;k++){
      const p=list[k]
      if(p.x>=0&&p.y>=0&&p.x<w&&p.y<h)next[(y*w+x)*6+k]=p.y*w+p.x
    }
  }
  return memo.routes={w,h,next,ways:new Map(),turn:null,mark:null}
}
// What depends on the unit in the cost of a cell: how it travels, how far a turn carries it, and which hero it is.
const wayName=(u,rank)=>JSON.stringify([rank.mobility??null,rank.mp,u.transport??null,u.hero?.id??null])
function way(a,u,rank){
  const name=wayName(u,rank)
  let x=a.ways.get(name)
  if(!x)a.ways.set(name,x={cost:new Float32Array(a.w*a.h).fill(NaN),ford:new Uint8Array(a.w*a.h),fields:new Map(),fresh:true})
  return x
}
function read(M,v,x,u,rank,w,i){
  const info=M.terrainInfo(v,i%w,(i-i%w)/w,u,0,rank)
  x.ford[i]=+!!info?.transit
  return x.cost[i]=Number.isFinite(info?.cost)&&info.cost>0?info.cost:Infinity
}
function refresh(M,v,x,u,rank,w){
  const {cost,ford}=x
  let same=true
  for(let i=0;i<cost.length;i++){
    const old=cost[i]
    if(old!==old)continue
    const wade=ford[i]
    if(read(M,v,x,u,rank,w,i)!==old||ford[i]!==wade)same=false
  }
  if(!same)x.fields.clear()
  x.fresh=true
}
export function routeField(M,v,a,x,u,rank,known,dens,goals){
  const {w,next}=a,size=known.length,mp=rank.mp,span=Math.max(1,Math.ceil(mp))+2
  const dist=new Float32Array(size).fill(Infinity),costs=x.cost,ford=x.ford
  const cost=i=>{
    const c=costs[i]
    return c===c?c:read(M,v,x,u,rank,w,i)
  }
  // A binary heap of [cost so far, cell and length of the crossing behind it].
  const heap=[],at=[]
  const push=(c,i)=>{
    let k=heap.length
    heap.push(c);at.push(i)
    while(k>0){
      const up=(k-1)>>1
      if(heap[up]<=c)break
      heap[k]=heap[up];at[k]=at[up];k=up
    }
    heap[k]=c;at[k]=i
  }
  const pop=()=>{
    const c=heap[0],i=at[0],last=heap.pop(),cell=at.pop()
    let k=0
    for(;;){
      let child=2*k+1
      if(child>=heap.length)break
      if(child+1<heap.length&&heap[child+1]<heap[child])child++
      if(heap[child]>=last)break
      heap[k]=heap[child];at[k]=at[child];k=child
    }
    if(heap.length){heap[k]=last;at[k]=cell}
    return [c,i]
  }
  for(const p of goals){
    if((p.z??0)||p.x<0||p.y<0||p.x>=w||p.y*w+p.x>=size)continue
    const i=p.y*w+p.x
    if(!known[i]||dist[i]===0)continue
    dist[i]=0
    push(0,i*span)
  }
  // On a crossing a dearer way may land sooner. Its alternatives are kept by the cost from the cell to dry ground.
  const crossings=new Map()
  while(heap.length){
    const [c,code]=pop(),i=Math.floor(code/span),length=code-i*span
    if(length?crossings.get(i)[length]!==c:dist[i]!==c)continue
    // Walking on from a neighbour enters this cell. Only a goal can be a cell that the unit cannot enter.
    let back=cost(i)
    if(back===Infinity)back=1
    const total=c+back
    for(let k=0;k<6;k++){
      const n=next[i*6+k]
      if(n<0||!known[n])continue
      const enter=cost(n)
      if(enter===Infinity)continue
      if(ford[n]||dens[n]){
        const cross=length+back
        if(cross+enter>mp)continue
        const slot=Math.ceil(cross)
        let list=crossings.get(n)
        if(!list)crossings.set(n,list=new Float32Array(span).fill(Infinity))
        let q=1
        while(q<=slot&&list[q]>total)q++
        if(q<=slot)continue
        list[slot]=total
        if(total<dist[n])dist[n]=total
        push(total,n*span+slot)
      }else if(total<dist[n]){
        dist[n]=total
        push(total,n*span)
      }
    }
  }
  return dist
}

function survey(M,v,o,turn,all,memo){
  const {width:w,height:h,tiles}=o
  const units=new Map(),own=[],foes=[]
  for(const u of v.units){
    if(u.hp<=0)continue
    if(!u.side)own.push(u)
    else if(!v.fog||M.explored(v,u))foes.push(u)
    else continue
    units.set(u.id,u)
  }
  const ranks=new Map()
  const stats=u=>{
    let r=ranks.get(u)
    if(!r)ranks.set(u,r=M.stats(u))
    return r
  }
  const lord=own.find(u=>u.type==='leader')
  const chief=foes.map(u=>u.type==='leader'),threat=foes.map(u=>stats(u).reach+1)
  const commander=M.mapOf(v)?.mission==='commander'
  // Enemy keeps and villages that are not ours, and the wild units, on explored ground only.
  const keeps=[],villages=[],known=new Uint8Array(tiles.length),dens=new Uint8Array(tiles.length)
  let seen=0,wild=''
  for(let i=0;i<tiles.length;i++){
    const row=tiles[i]
    if(row[tile.unknown])continue
    known[i]=1
    seen++
    if(row[tile.leaderSpawn]<0)keeps.push({x:i%w,y:Math.floor(i/w),z:0})
    if(row[tile.village]&&row[tile.villageOwner]!==1)villages.push({x:i%w,y:Math.floor(i/w),z:0})
    if(row[tile.wild]&&v.wild){
      dens[i]=1
      wild+=i+' '
    }
  }
  // Route fields of a unit, one per kind of goal.
  const routes=atlas(M,w,h,memo),goals={Foe:foes,Leader:foes.filter((u,i)=>chief[i]),Keep:keeps,Village:villages}
  const stamps=Object.fromEntries(goalKinds.map(k=>
    [k,seen+'|'+wild+'|'+goals[k].map(p=>p.x+','+p.y+','+(p.z??0)).join(' ')]))
  const mark=own.filter(u=>u.hero).map(u=>u.hero.id+'@'+u.x+','+u.y+','+(u.z??0)).join(' ')+'|'+
    JSON.stringify(v.hired??null)+'|'+(v.domains?JSON.stringify(v.domains):'')
  if(routes.turn!==turn||routes.mark!==mark){
    routes.turn=turn
    routes.mark=mark
    for(const x of routes.ways.values())x.fresh=false
  }
  function fields(u,rank){
    if(u.z)return null
    const x=way(routes,u,rank),out={}
    if(!x.fresh)refresh(M,v,x,u,rank,w)
    for(const k of goalKinds){
      if(!goals[k].length)continue
      let kept=x.fields.get(k)
      if(kept?.stamp!==stamps[k])x.fields.set(k,kept={stamp:stamps[k],dist:routeField(M,v,routes,x,u,rank,known,dens,goals[k])})
      out[k]=kept.dist
    }
    return out
  }
  const nearest=(p,list)=>{
    let n=FAR
    for(const q of list){
      const d=M.distance(p,q)
      if(d<n)n=d
    }
    return n
  }
  const ground=p=>p.x>=0&&p.y>=0&&p.x<w&&p.y<h&&!(p.z??0)?tiles[p.y*w+p.x][tile.defense]:0
  // Distances from one cell to every visible foe.
  function spot(p){
    const ds=new Array(foes.length)
    let foe=FAR,leader=FAR,near=0
    for(let i=0;i<foes.length;i++){
      const d=ds[i]=M.distance(p,foes[i])
      if(d<foe)foe=d
      if(chief[i]&&d<leader)leader=d
      if(d<=threat[i])near++
    }
    return {ds,foe,leader,near}
  }
  // One exchange as the engine forecasts it, graded with the weights of the base tactic of the script
  // (initiative() in games/mistvale/v4-policy.js). `a` is the unit where it would stand.
  function duel(a,i,weapon,stay,at){
    meter.duels++
    try{
      const foe=foes[i],f=M.forecast(v,a,foe,weapon),r=M.exchangeOdds(a,foe,f)
      const head=chief[i]&&commander,urgent=!!lord&&M.distance(foe,lord)<=threat[i]
      const pressure=at.near-(at.ds[i]<=threat[i]?1:0)
      at.cover??=M.evasion(v,a)
      const score=r.dealt+36*r.kill-1.1*r.taken-(a.type==='leader'?135:42)*r.loss+
        (head?45+105*r.kill:urgent?19:0)+at.cover*.1+(stay?5:0)+(f.defender?0:5)-pressure*(head?2:8)
      const out={dealt:r.dealt,kill:r.kill,taken:r.taken,loss:r.loss,free:+!f.defender,pressure,chief:+chief[i],
        urgent:+urgent,score}
      for(const x of Object.values(out))if(!Number.isFinite(x))throw Error('Forecast')
      return out
    }catch{
      meter.failed++
      return null
    }
  }
  const moves=new Map(),attacks=new Map(),legal=new Array(kinds.length).fill(0)
  for(const a of all){
    legal[kindAt.get(a.kind)]++
    const group=a.kind==='move'?moves:a.kind==='attack'?attacks:null
    if(!group)continue
    let list=group.get(a.id)
    if(!list)group.set(a.id,list=[])
    list.push(a)
  }
  // Where a unit stands, what it can strike now and what each of its destinations offers.
  function standing(u){
    const rank=stats(u),reach=rank.attacks.reduce((n,x)=>Math.max(n,x.reach),0),at=spot(u)
    const st={foe:at.foe,leader:at.leader,keep:nearest(u,keeps),village:nearest(u,villages),
      home:lord&&lord!==u?M.distance(u,lord):FAR,cells:new Map(),far:0,duels:new Map(),here:null,open:null,
      best:null,sorted:null,scores:[],hits:[],mp:Math.max(1,rank.mp),routes:null,routeSorted:null}
    for(const a of attacks.get(u.id)??[]){
      const i=foes.indexOf(units.get(a.target)),weapon=rank.attacks[a.attack]
      if(i<0||!weapon)continue
      const x=duel(u,i,weapon,true,at)
      if(!x)continue
      st.duels.set(a,x)
      st.hits.push(x.score)
      if(!st.here||x.score>st.here.score)st.here=x
    }
    st.hits.sort((a,b)=>b-a)
    const list=moves.get(u.id)
    if(list){
      const sorted={foe:[],leader:[],keep:[]},field=fields(u,rank),from=u.y*w+u.x
      if(field){
        st.routes=Object.fromEntries(Object.entries(field).map(([k,dist])=>[k,dist[from]]))
        st.routeSorted=Object.fromEntries(Object.keys(field).map(k=>[k,[]]))
      }
      for(const c of list){
        const here=spot(c),step=M.distance(u,c)
        const cell={step,foe:here.foe,leader:here.leader,keep:nearest(c,keeps),village:nearest(c,villages),
          home:lord&&lord!==u?M.distance(c,lord):FAR,reach:0,leaderReach:0,ex:null,routes:null}
        if(field&&!(c.z??0)){
          cell.routes={}
          for(const [k,dist] of Object.entries(field)){
            const x=cell.routes[k]=dist[c.y*w+c.x]
            st.routeSorted[k].push(x)
          }
        }
        if(here.foe<=reach){
          const a={...u,x:c.x,y:c.y,z:c.z??0}
          for(let i=0;i<foes.length;i++){
            if(here.ds[i]>reach||!M.inReach(v,a,foes[i],reach))continue
            cell.reach++
            if(chief[i])cell.leaderReach=1
            for(const weapon of rank.attacks){
              if(here.ds[i]>weapon.reach)continue
              const x=duel(a,i,weapon,false,here)
              if(x&&(!cell.ex||x.score>cell.ex.score))cell.ex=x
            }
          }
        }
        if(cell.ex){
          st.scores.push(cell.ex.score)
          if(!st.open||cell.ex.score>st.open.score)st.open=cell.ex
        }
        if(step>st.far)st.far=step
        sorted.foe.push(cell.foe);sorted.leader.push(cell.leader);sorted.keep.push(cell.keep)
        st.cells.set(cellKey(c),cell)
      }
      for(const q of [...Object.values(sorted),...Object.values(st.routeSorted??{})])q.sort((a,b)=>a-b)
      st.sorted=sorted
      st.scores.sort((a,b)=>b-a)
      st.bestVillage=Math.min(FAR,...[...st.cells.values()].map(c=>c.village))
    }
    const top=Math.max(st.here?st.here.score:-Infinity,st.open?st.open.score:-Infinity)
    if(Number.isFinite(top))st.best=top
    return st
  }
  const standings=new Map()
  for(const id of new Set([...moves.keys(),...attacks.keys()])){
    const u=units.get(id)
    if(u&&!u.side)standings.set(id,standing(u))
  }
  const stand=u=>{
    let st=standings.get(u.id)
    if(!st)standings.set(u.id,st=standing(u))
    return st
  }
  // The order of the units that can still move, by their distance to the nearest visible foe, and the order
  // of the units that have an exchange, by the best one.
  const reachers=[...moves.keys()].map(id=>standings.get(id)?.foe??FAR).sort((a,b)=>a-b)
  const bests=[...standings.values()].filter(st=>st.best!==null).map(st=>st.best).sort((a,b)=>b-a)
  const prev=turn.prev??null
  const state=[+!prev,...kinds.map(k=>+(prev?.kind===k)),...legal.map(n=>Math.min(1,Math.log1p(n)/7)),
    Math.min(1,moves.size/12),Math.min(1,[...moves.keys()].filter(id=>!turn.last.has(id)).length/12),
    Math.min(1,attacks.size/6),Math.min(1,[...standings.values()].filter(st=>st.open).length/6),
    Math.min(1,turn.last.size/Math.max(1,own.length)),
    +(prev?.id!==undefined&&attacks.has(prev.id)),+(prev?.id!==undefined&&moves.has(prev.id)),
    bests.length?clamp(bests[0]/60,-1,2):0]
  const town=v.eco?Object.create(v,{config:{value:{race:v.config.race}}}):null
  const recruits=new Map()
  function exchange(x,d,best,place,gain){
    x[col.exchange]=1
    x[col.dealt]=clamp(d.dealt/40,0,2);x[col.kill]=clamp(d.kill,0,1)
    x[col.taken]=clamp(d.taken/40,0,2);x[col.loss]=clamp(d.loss,0,1)
    x[col.free]=d.free;x[col.pressure]=Math.min(2,d.pressure/4);x[col.chief]=d.chief;x[col.urgent]=d.urgent
    x[col.score]=clamp(d.score/60,-2,3);x[col.scoreBest]=+best;x[col.scoreRank]=place;x[col.scoreGain]=gain
  }
  const above=(sorted,x)=>{
    let n=0
    while(n<sorted.length&&sorted[n]>x)n++
    return sorted.length>1?n/(sorted.length-1):0
  }
  function row(a){
    const x=new Array(actionFields.length).fill(0)
    if(prev){
      x[col.sameActor]=+(a.id!==undefined&&a.id===prev.id)
      x[col.sameKind]=+(a.kind===prev.kind)
      x[col.sameOp]=+(a.op!==undefined&&a.op===prev.op)
      x[col.sameType]=+(a.type!==undefined&&a.type===prev.type)
      x[col.sameTarget]=+(a.target!==undefined&&a.target===prev.target)
    }
    const u=a.id!==undefined?units.get(a.id):undefined
    if(u&&!u.side){
      const st=stand(u)
      x[col.unit]=1
      x[col.unitFoe]=Math.min(1,st.foe/10);x[col.unitLeader]=Math.min(1,st.leader/20)
      x[col.unitRank]=moves.has(u.id)?below(reachers,st.foe):1
      x[col.unitAttacks]=+!!st.here;x[col.unitStrikes]=+!!st.open
      x[col.unitCells]=Math.min(1,st.cells.size/60)
      if(st.best!==null){
        x[col.unitBest]=clamp(st.best/60,-2,3)
        x[col.unitBestRank]=1-above(bests,st.best)*(bests.length-1)/bests.length
        x[col.unitFirst]=+(st.best===bests[0])
      }
      const cell=a.kind==='move'?st.cells.get(cellKey(a)):undefined
      if(cell){
        x[col.stepShare]=st.far?cell.step/st.far:0;x[col.fullStep]=+(cell.step===st.far)
        if(st.sorted.foe[0]<FAR){
          x[col.foeGain]=clamp((st.foe-cell.foe)/5);x[col.foeRank]=below(st.sorted.foe,cell.foe)
          x[col.foeBest]=+(cell.foe===st.sorted.foe[0])
        }
        if(st.sorted.leader[0]<FAR){
          x[col.leaderGain]=clamp((st.leader-cell.leader)/5);x[col.leaderRank]=below(st.sorted.leader,cell.leader)
          x[col.leaderBest]=+(cell.leader===st.sorted.leader[0])
        }
        if(st.sorted.keep[0]<FAR){
          x[col.keepGain]=clamp((st.keep-cell.keep)/5);x[col.keepRank]=below(st.sorted.keep,cell.keep)
          x[col.keepBest]=+(cell.keep===st.sorted.keep[0])
        }
        if(st.bestVillage<FAR){
          x[col.villageGain]=clamp((st.village-cell.village)/5);x[col.villageBest]=+(cell.village===st.bestVillage)
          x[col.captures]=+!cell.village
        }
        if(cell.home<FAR)x[col.homeGain]=clamp((st.home-cell.home)/5)
        x[col.reach]=Math.min(1,cell.reach/4);x[col.leaderReach]=cell.leaderReach
        x[col.cover]=ground(a)-ground(u)
        for(const k of cell.routes?goalKinds:[]){
          const here=cell.routes[k],best=st.routeSorted[k]?.[0]
          // A goal that no destination of the unit can reach over explored ground says nothing.
          if(here===undefined||!(best<Infinity))continue
          if(st.routes[k]<Infinity&&here<Infinity)x[col['route'+k+'Gain']]=clamp((st.routes[k]-here)/st.mp,-1,1.5)
          x[col['route'+k+'Rank']]=below(st.routeSorted[k],here)
          x[col['route'+k+'Best']]=+(here===best)
        }
        if(cell.ex)exchange(x,cell.ex,cell.ex.score===st.scores[0],above(st.scores,cell.ex.score),
          clamp((cell.ex.score-(st.here?st.here.score:0))/60,-2,2))
      }
      const d=a.kind==='attack'?st.duels.get(a):undefined
      if(d)exchange(x,d,d.score===st.hits[0],above(st.hits,d.score),0)
    }
    if(a.kind==='economy'&&town){
      let q=null
      try{q=M.economy.quote(town,a)}catch{meter.failed++}
      if(q){
        const stock=M.ecoStock(v,0),gold=v.gold?.[0]??0,cost=q.cost??{}
        let goods=0,slack=FAR,change=q.gold??0
        for(const [k,n] of Object.entries(cost)){
          if(k==='gold'){change-=n;continue}
          goods-=n
          if(n>0)slack=Math.min(slack,(stock?.[k]??0)-n)
        }
        x[col.goldChange]=clamp(change/200,-2,2);x[col.goldLeft]=clamp((gold+change)/200,0,2)
        x[col.goodsChange]=clamp(goods/20,-2,2)
        if(a.op==='buy'||a.op==='sell'){
          x[col.stock]=clamp((stock?.[a.type]??0)/40,0,2)
          x[col.price]=clamp(Math.abs(q.gold??0)/Math.max(1,a.amount??1)/10,0,2)
        }
        if(slack<FAR)x[col.slack]=clamp(slack/40,0,2)
      }
    }
    if(a.kind==='recruit'){
      let r=recruits.get(a.type)
      if(r===undefined){
        r=null
        try{
          const t=M.stats(M.twilightUnit(v,{side:0,type:a.type}))
          r=[clamp(t.cost/Math.max(1,v.gold?.[0]??0),0,1),clamp(t.hp/80,0,2),clamp(t.mp/10,0,2),clamp(t.reach/5,0,2),
            clamp(Math.max(0,...t.attacks.map(k=>k.strikes*k.damage))/60,0,2)]
          if(!r.every(Number.isFinite))r=null
        }catch{meter.failed++}
        recruits.set(a.type,r)
      }
      if(r)[x[col.recruitCost],x[col.recruitHp],x[col.recruitMp],x[col.recruitReach],x[col.recruitPower]]=r
    }
    return x
  }
  return {state,row}
}

// Append the columns of a set to the input that encode() made for these options. `all` is the full legal menu
// the options were drawn from. `memo` belongs to one seat and lasts for its game: it keeps what does not change
// between decisions. A sealed input is returned as it is.
export function extend(name,M,v,o,turn,all,options,input,memo={}){
  if(name==='base')return input
  if(name!=='plus')throw Error('Unknown feature set '+name)
  const started=performance.now()
  const scene=survey(M,v,o,turn,all,memo)
  for(const x of scene.state)input.state.push(x)
  for(const [i,a] of options.entries()){
    const more=scene.row(a),target=input.features[i]
    for(const x of more)target.push(x)
  }
  meter.ms+=performance.now()-started
  return input
}
