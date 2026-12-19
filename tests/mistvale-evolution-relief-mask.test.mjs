import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {masked} from '../scripts/mistvale-evolution-relief-mask.mjs'
import {local} from '../scripts/mistvale-evolution-maneuver-stage.mjs'
import {landings,begin,place} from '../scripts/mistvale-evolution-contact-field.mjs'

// Execute the unmodified engine in a private realm. No edits to the main
// runtime's scenario resolver, terrain, movement overlay or shared caches.
const source=readFileSync(new URL('../games/mistvale/engine.js',import.meta.url),'utf8')
function position(hidden,water=false){
  const w=12,h=12
  const tiles=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
    if(x===6&&y===7)return hidden
    if(x===5&&y===7&&water)return 'w'
    return (x===6&&[6,8,9].includes(y)||x===5&&[6,7].includes(y))?'.':'m'
  }).join(''))
  const map={w,h,tiles,layers:[{w,h,tiles}]}
  const A={stats:M.stats,skillTurn:()=>{},scenarioMap:()=>map,v4Visible:s=>s,
    explored:(s,p)=>s.fog[0][p.y*w+p.x]==='0'}
  runInNewContext(source,{MV:A})
  const u={id:2,type:'infantry',hp:25,x:6,y:6,mp:5,side:1,acted:false}
  const own={...u,id:1,side:0,y:9,acted:true}
  const live={phase:'playing',round:5,side:0,units:[own,u],config:{},fog:['0'.repeat(90)+'1'+'0'.repeat(w*h-91)]}
  return {A,live}
}
const at=(x,y)=>p=>p.x===x&&p.y===y
const plain=value=>JSON.parse(JSON.stringify(value))

test('a shortcut behind fog no longer flips the engagement trigger',()=>{
  const cases=['.','m','?'].map(tile=>{
    const {A,live}=position(tile),before=structuredClone(live),moves=A.moves
    const P=masked(Object.freeze(A),live),enemy=begin(A,live,1,5)
    const old=local(A,live),fixed=local(P,live)
    const dest=landings(P,enemy,2).find(at(6,8))
    assert.deepEqual(plain(dest.path),[{x:5,y:6,z:0},{x:5,y:7,z:0},{x:6,y:8,z:0}])
    assert.equal(dest.cost,3)
    assert.ok(dest.path.every(p=>A.explored(enemy,p)))
    assert.deepEqual(live,before)
    assert.equal(A.moves,moves)
    assert.notEqual(P.moves,moves)
    return {old,fixed}
  })
  assert.equal(cases[0].old,null)
  assert.deepEqual(cases[1].old,{side:1,ours:false,from:2,to:1,mobile:true})
  for(const row of cases)assert.deepEqual(row.fixed,cases[1].old)
})

test('forecast observes each new fog mask, occupancy and MP without borrowing later observations',()=>{
  const {A,live}=position('.'),P=masked(A,live),board=begin(A,live,1,5)
  const dest=b=>landings(P,b,2).find(at(6,8))
  assert.equal(dest(board).cost,3)
  const blocked={...board,units:[...board.units,{...board.units[0],id:7,x:5,y:6}]}
  assert.equal(dest(blocked),undefined)
  const short={...board,units:board.units.map(t=>({...t,mp:2}))}
  assert.equal(dest(short),undefined)
  assert.equal(dest({...short,fog:['0'.repeat(144)]}).cost,2)
  assert.equal(dest(short),undefined)
  const moved=place(board,2,dest(board))
  assert.equal(moved.units[1].mp,board.units[1].mp-3)
  assert.equal(board.units[1].y,6)
})

test('portable projection avoids unknown water depth, active dens and lethal sites',()=>{
  const fn=runInNewContext('('+masked.toString()+')')
  const {A,live}=position('.'),board=begin(A,live,1,5),P=fn(A,live)
  const get=()=>landings(P,board,2).find(at(6,8))
  assert.equal(get().cost,3)
  A.wildAt=(_,p)=>at(6,8)(p)
  assert.equal(get(),undefined)
  A.wildAt=()=>false
  A.defensePreview=(_,u,p)=>at(5,7)(p)?{failed:true}:null
  assert.equal(get(),undefined)
  assert.equal(landings(P,board,2).find(at(5,7)).special,true)
  const water=position('m',true),view=begin(water.A,water.live,1,5)
  const testWater=fn(water.A,water.live)
  const old=water.A.routes
  let checked=false
  water.A.routes=(s,u,goals,traffic,allowed)=>{
    checked=true
    assert.equal(allowed({x:5,y:7,z:0}),false)
    return old(s,u,goals,traffic,allowed)
  }
  assert.equal(landings(testWater,view,2).find(at(6,8)),undefined)
  assert.ok(checked)
})

test('real FFA root moves still obey the actual path and command legality under fog',t=>{
  const g=open({seed:135,size:3,races:[0,1],fog:'all'})
  t.after(()=>g.dispose())
  const s=M.v4Visible(g.view()),u=s.units.find(t=>!t.side&&t.type==='archer')
  const P=masked(M,s)
  const raw=landings(M,s,u.id,{root:true}),actual=landings(P,s,u.id,{root:true})
  assert.deepEqual(actual,raw)
  const p=actual.find(t=>!t.special&&!t.hold)
  assert.ok(p)
  assert.ok(g.act({kind:'move',id:u.id,x:p.x,y:p.y,z:p.z}))
  assert.equal(g.s.units.find(t=>t.id===u.id).mp,u.mp-p.cost)
  const next=M.v4Visible(g.view())
  assert.deepEqual(landings(P,next,u.id,{root:true}),landings(M,next,u.id,{root:true}))
})

test('no-fog games stay unchanged and public views need no private random streams',t=>{
  const g=open({seed:135,size:3,races:[0,1],fog:'off'})
  t.after(()=>g.dispose())
  const s=M.v4Visible(g.view()),P=masked(M,s)
  const denied={get(){throw Error('read private random stream')},enumerable:true}
  for(const [obj,k] of [[s,'seed'],[s,'rng'],[s.config,'seed'],[s.eco,'rng']])Object.defineProperty(obj,k,denied)
  const next=begin(P,s,1,s.round)
  const id=next.units.find(t=>t.side===1&&!t.guard).id
  assert.deepEqual(landings(P,next,id),landings(M,next,id))
  assert.deepEqual(local(P,s),local(M,s))
})
