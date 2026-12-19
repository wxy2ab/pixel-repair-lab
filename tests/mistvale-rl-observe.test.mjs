import test from 'node:test'
import assert from 'node:assert/strict'
import {observe,G,T,U,globalFields,tileFields,unitFields} from '../scripts/mistvale-rl-observe.mjs'

const eq=assert.deepEqual
const blocked=()=>assert.fail('private data was read')
const at=(row,columns,key)=>{
  const i=columns.indexOf(key)
  assert.notEqual(i,-1,key)
  return row[i]
}
function check(o){
  const {global,tiles,units,width,height}=o
  eq(global.length,G)
  eq(tiles.length,width*height)
  for(const [rows,n,offset] of [[[global],G,0],[tiles,T,0],[units,U,2]]){
    for(const row of rows){
      assert.ok(Array.isArray(row)&&row.length===n)
      assert.ok(row.every((x,k)=>Number.isFinite(x)&&(k<offset||Math.abs(x)<=1)))
    }
  }
  for(const list of [globalFields,tileFields,unitFields])eq(list.length,new Set(list).size)
}
function fixture(){
  const a={x:0,y:1,hp:15,mp:3,side:0,type:'infantry',id:1,order:'march'}
  const b={x:1,y:0,hp:20,mp:0,side:1,type:'archer',id:3,acted:true}
  const c={x:2,y:0,hp:40,mp:5,side:1,get type(){return blocked()}}
  const hidden={x:2,y:0,get item(){return blocked()},get type(){return blocked()}}
  const map={w:3,h:2,limit:50,tiles:[['f','v',null],['k','b','m']],
    loot:[hidden,{x:1,y:1,item:'boots'}],treasure:hidden,
    economy:{sources:[hidden,{x:0,y:0,type:'wood'}],plots:[hidden,{x:0,y:1,type:'hall'}]},
    spawns:[hidden,{x:0,y:1,type:'leader',side:0}]}
  Object.defineProperty(map.tiles[0],2,{get:blocked})
  const eco={capitals:[null,null],sites:[null,{side:0,level:2}],owners:[1,0],
    forts:{'1,0':{level:2,side:1}},stocks:[{wood:6,metal:9}]}
  for(const [list,i] of [[eco.capitals,1],[eco.sites,0],[eco.owners,0],[eco.stocks,1]])
    Object.defineProperty(list,i,{get:blocked})
  const v={config:{sides:2,race:1,get seed(){return blocked()}},get seed(){return blocked()},
    get rng(){return blocked()},get nextId(){return blocked()},round:3,side:0,gold:[25],fog:true,
    units:[b,c,{...a,hp:0},a],villages:{'1,0':1},eco}
  const M={mapOf:()=>map,explored:(_,p)=>p.y!==0||p.x!==2,villageKey:p=>p.x+','+p.y,
    wildUnits:()=>[hidden],items:{boots:{kind:'equip'}},groundPower:(_,k)=>k==='k'?15:0,
    formation:u=>u===a?'line':'bow',stats:()=>({hp:30,mp:6,reach:2,attacks:[{damage:7,strikes:2,reach:2}]}),
    skillPoints:()=>2,skillCap:()=>6,auraOf:()=>null,
    skillEffects(s,u){
      eq(s.units,[b,a])
      return {list:u===a?[{power:10},{power:-5}]:[]}
    },
    combatProfile(s){eq(s.eco.capitals[1],undefined);return {physicalDefense:12,magicDefense:6}}}
  return {M,v,a,b}
}

test('unknown cells are blank and unit order and public effects survive filtering',()=>{
  const {M,v}=fixture(),o=observe(M,v)
  check(o)
  eq(o.units.map(r=>r.slice(0,2)),[[1,0],[0,1]])
  const [enemy,ally]=o.units
  eq(at(ally,unitFields,'hpFraction'),.5)
  eq(at(ally,unitFields,'mpFraction'),.5)
  eq(at(ally,unitFields,'positive'),.1)
  eq(at(ally,unitFields,'negative'),-.05)
  eq(at(ally,unitFields,'order_march'),1)
  eq(at(ally,unitFields,'role_line'),1)
  eq(at(ally,unitFields,'groundPower'),1)
  eq(at(enemy,unitFields,'acted'),1)
  eq(at(enemy,unitFields,'type_archer'),1)
  eq(at(enemy,unitFields,'role_bow'),1)
  eq(at(enemy,unitFields,'side1'),1)
  eq(at(o.tiles[1],tileFields,'foe'),1)
  eq(at(o.tiles[1],tileFields,'fortOwner'),-1/3)
  eq(at(o.tiles[1],tileFields,'villageOwner'),-1/3)
  eq(o.tiles[2],[1,...new Array(T-1).fill(0)])
  eq(at(o.tiles[3],tileFields,'friend'),1)
  eq(at(o.tiles[3],tileFields,'buildingLevel'),.4)
  eq(at(o.tiles[0],tileFields,'sourceOwner'),1)
  eq(at(o.tiles[4],tileFields,'equipment'),1)
  eq(at(o.global,globalFields,'explored'),5/6)
  eq(at(o.global,globalFields,'sources'),1/20)
})
test('each call snapshots fresh public resources, items and health without aliasing',()=>{
  const {M,v,a}=fixture(),before=observe(M,v)
  v.taken=[1]
  v.gold[0]=28
  a.hp=1
  const after=observe(M,v)
  eq(at(before.tiles[4],tileFields,'loot'),1)
  eq(at(after.tiles[4],tileFields,'loot'),0)
  eq(at(after.global,globalFields,'gold'),28/200)
  eq(at(after.units[1],unitFields,'hpFraction'),1/30)
  before.tiles[2][3]=7
  eq(observe(M,v),after)
})
test('native public observer works for every rotated seat with and without fog',async t=>{
  const {M}=await import('../scripts/mistvale-v136-forks.mjs')
  const {open}=await import('../scripts/mistvale-v138-ffa.mjs')
  const {protectedView}=await import('../scripts/mistvale-evolution-inlet-sight.mjs')
  const mask=protectedView(M)
  try{
    for(const fog of ['partial','off']){
      const game=open({seed:2193721,sides:3,races:[4,1,2],race:4,mode:'city',size:4,
        victory:'leaders',fog,richness:1,project:'trade',buildings:4})
      try{
        for(let seat=0;seat<3;seat++){
          const v=game.view(),snapshot=structuredClone(v)
          const result=mask.wrap(()=>({next(s){
            const known=s.units.filter(u=>u.hp>0&&(!u.side||!s.fog||M.explored(s,u)))
            const o=observe(M,s)
            eq(o.units.map(r=>r.slice(0,2)),known.map(u=>[u.x,u.y]))
            for(const [i,u] of known.entries())eq(at(o.units[i],unitFields,'type_'+u.type),1)
            eq(o.tiles.some(r=>r[0]),fog==='partial')
            for(const r of o.tiles)eq(r.slice(0,11).reduce((a,x)=>a+x,0),1)
            return o
          }}))(v).next(v)
          check(result)
          eq(v,snapshot)
          if(!seat)t.diagnostic(JSON.stringify({fog,width:result.width,height:result.height,
            unknown:result.tiles.filter(r=>r[0]).length,units:result.units.length,G,T,U}))
          if(seat<2)game.act({kind:'end'})
        }
      }finally{game.dispose()}
    }
  }finally{mask.close()}
})
