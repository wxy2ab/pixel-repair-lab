// Private synchronous generation for search workers. One scratch chapter
// per engine instance, replaced only after its caller has finished searching.
import {pathToFileURL} from 'node:url'
const slots=new WeakMap()
const tasks=['finish','relief','screen','focus','heights','bridge','finish','duel']
const biome={plain:'.......rrfh',woods:'...ffffrfhh',ridge:'...hhhfrrhh',
  ruins:'..r.ccffchr',pass:'...mhfrrhm.',river:'...hr.rfh..'}
const book=[null,'dusk','grove','forge',null,'sky']

function mix(x){
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}

// Shared troop IDs switch human/undead ranks independently of turn order.
// Other commanders have their own stat and terrain profiles.
function identity(M,type,race,side){
  const flags={}
  if(race<=1&&M.twilightType(type)&&race!==side)flags.twilight=true
  if(type==='leader'){
    if(race===4)flags.tideLord=true
    if(book[race])flags.bookLord=book[race]
  }
  return flags
}

function arrange(M,draw,race,enemyRace,terrain,task){
  const w=5+draw(3),h=4+draw(3),mid=w>>1,y=h>>1
  const left=mid-1,right=mid+1,north=y-1,south=y+1
  const pick=a=>a[draw(a.length)]
  const board=Array.from({length:h},()=>Array.from({length:w},()=>pick(biome[terrain])))
  // Every army can reach the crossing even if the flanks are impassable.
  for(let x=0;x<w;x++)board[y][x]='.'
  if(terrain==='river'){
    for(let j=0;j<h;j++)board[j][mid]=j===y?'b':'w'
  }else{
    board[y][mid]=task==='heights'||task==='finish'?'h':pick('.chf')
    board[north][mid]='f'
    board[south][mid]=task==='heights'?'h':'.'
  }
  const spawns=[]
  function spawn(side,x,row,role){
    const faction=side?enemyRace:race
    let type='leader',branch=draw(4)?0:1+draw(2)
    if(role){
      const roster=M.rosterFor(faction)
      // A grove army only unlocks a line or armored screen on promotion.
      if(role==='screen')branch=faction===2?1:0
      if(role==='bow')branch=0
      const pool=roster.filter(type=>{
        const unit={type,side,branch:role==='screen'?branch:0,...identity(M,type,faction,side)}
        if(role==='screen')return ['line','armor'].includes(M.formation(unit))
        if(role==='bow')return M.stats(unit).attacks.some(a=>a.reach>=2&&!a.magic)
        if(role==='close')return M.stats(unit).reach===1
        return true
      })
      type=pick(pool.length?pool:roster)
    }
    if('wm'.includes(board[row][x]))board[row][x]='.'
    spawns.push({type,x,y:row,z:0,side,branch})
  }
  const finish=task==='finish',duel=task==='duel'||finish
  const forward=duel||task==='relief'||task==='screen'
  spawn(0,forward?left:left-1,y)
  if(!duel){
    spawn(0,left,forward?south:y,task==='screen'?'screen':
      task==='bridge'||task==='heights'?'bow':'any')
    if(task==='focus'||draw(2))spawn(0,left,north,'any')
  }else if(finish&&draw(2))spawn(0,left-1,north,'any')
  spawn(1,duel||task==='focus'?right:right+1,y)
  if(!duel){
    const close=task==='relief'
    spawn(1,close?mid:right,task==='focus'?south:y,
      close?'close':task==='screen'?'bow':'any')
    if(draw(2))spawn(1,right,north,'any')
  }else if(draw(3)===0)spawn(1,right+1,south,'any')
  // On odd-width boards reflection preserves the offset hex grid.
  if(w%2&&draw(2)){
    for(const row of board)row.reverse()
    for(const u of spawns)u.x=w-1-u.x
  }
  const tiles=board.map(row=>row.join(''))
  const map={w,h,tiles,layers:[{z:0,w,h,tiles}],spawns,portals:[],loot:[],veterans:[],
    gold:[0,0],recruits:[],enemies:[],mission:'commander',limit:5+draw(4),
    // items.js compares the chest coordinate even on a map with no loot.
    treasure:{x:-1,y:-1,z:0}}
  if(M.battle)map.rules={war:false,city:false,puzzle:false}
  return map
}

// Require two distinct firing positions. In last-turn exercises the
// difference must also matter to exact, pre-roll commander kill odds.
function alternatives(M,s,finish){
  const enemy=s.units.filter(v=>v.side&&(!finish||v.type==='leader'))
  let positions=0,low=1,high=0
  for(const u of s.units){
    if(u.side||u.acted)continue
    const rank=M.stats(u)
    for(const p of [u,...M.moves(s,u.id,true)]){
      const a=p===u?u:{...u,x:p.x,y:p.y,mp:u.mp-p.cost}
      let legal=false
      for(const v of enemy){
        if(!M.inReach(s,a,v,rank.reach))continue
        legal=true
        if(finish)for(const hit of rank.attacks){
          if(M.distance(a,v)>hit.reach)continue
          const chance=M.exchangeOdds(a,v,M.forecast(s,a,v,hit)).kill
          low=Math.min(low,chance)
          high=Math.max(high,chance)
        }
      }
      if(legal&&++positions>=2&&(!finish||high-low>.04))return true
    }
  }
  return false
}

export function makeLesson(M,seed){
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Expected a uint32 lesson seed')
  let i=0
  const draw=n=>Math.floor(mix(seed+Math.imul(++i,0x9e3779b9))*n/4294967296)
  const race=draw(6),enemyRace=(race+1+draw(5))%6
  const task=tasks[draw(tasks.length)],finish=task==='finish'
  const terrain=task==='bridge'?'river':task==='heights'?'ridge':
    Object.keys(biome)[draw(5)]
  const maps=M.chapters
  let slot=slots.get(maps)
  if(!slot||maps[slot.index]!==slot.map){
    slot={index:maps.length}
    slots.set(maps,slot)
  }
  for(let attempt=0;attempt<64;attempt++){
    const map=arrange(M,draw,race,enemyRace,terrain,task)
    maps[slot.index]=slot.map=map
    // Use separate streams for setup and engine combat. No command, hit
    // or result is sampled in the acceptance test.
    const s=M.newGame(slot.index,mix(seed^0x9747b28c))
    s.round=finish?map.limit:1+draw(4)
    for(const u of s.units){
      Object.assign(u,identity(M,u.type,u.side?enemyRace:race,u.side))
      const rank=M.stats(u)
      const spent=!u.side&&u.type!=='leader'&&finish
      u.acted=spent
      u.mp=spent?0:rank.mp
      u.hp=Math.ceil(rank.hp*(55+draw(46))/100)
      if(u.type==='leader'){
        if(task==='relief'&&!u.side)u.hp=7+draw(10)
        if(task==='screen'&&!u.side)u.hp=9+draw(9)
        if(task==='focus'&&u.side)u.hp=Math.ceil(rank.hp*.58)
        if(finish&&u.side)u.hp=7+draw(13)
      }
    }
    if(!alternatives(M,s,finish))continue
    const ready=s.units.filter(v=>!v.side&&!v.acted).length
    return {s,map,meta:{race,enemyRace,terrain,task,ready}}
  }
  throw Error('Could not form a tactical choice for lesson '+seed)
}

// Run directly for a readable preview. Imports do not initialize an
// engine or print a map when used inside search workers.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for(const name of ['campaign','units','creatures','abilities','heroes','studies','items','tactics','engine'])
    await import('../games/mistvale/'+name+'.js')
  const M=globalThis.MV
  const arg=process.argv[2]==='--seed'?process.argv[3]:process.argv[2]
  const seed=Number(arg?.replace(/^--seed=/,'')??0)
  const {s,map,meta}=makeLesson(M,seed)
  const races=['人族','亡灵','精灵','矮人','海族','云翼']
  const tasks={relief:'解围',finish:'末轮终结',screen:'掩护',focus:'集火',heights:'抢高地',bridge:'过桥',duel:'决斗'}
  console.log('种子',seed,'  ',races[meta.race],'vs',races[meta.enemyRace],
    '  ',tasks[meta.task],meta.terrain,'  回合',s.round+'/'+map.limit)
  console.log('  '+Array.from({length:map.w},(_,x)=>' '+x+' ').join(''))
  map.tiles.forEach((row,y)=>{
    const text=[...row].map((t,x)=>{
      const u=s.units.find(p=>p.x===x&&p.y===y)
      return t+(u?u.id:' ')+' '
    }).join('')
    console.log(y+' '+text)
  })
  console.log('. 平地  f 森林  h 高地  r 道路  c 城墙  m 山峰  w 水域  b 桥')
  for(const u of s.units){
    const r=M.stats(u)
    console.log(u.id,u.side?'敌军':'友军',r.name.zh,'HP',u.hp+'/'+r.hp,
      u.acted?'已行动':'移动 '+u.mp,'射程',r.reach)
  }
}
