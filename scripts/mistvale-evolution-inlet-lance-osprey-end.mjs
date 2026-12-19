// Inspect unused actions in frozen public SEARCH views at the actual end order.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control,setup} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {replay} from './mistvale-evolution-inlet-selfplay-replay.mjs'
const revision=version([...sources('mistvale-evolution-inlet-lance-osprey-end.mjs')].sort())
export const root=join(home,'lance-osprey-end',revision)
const surface=u=>!u.z&&!u.guard&&!u.transport&&u.hp>0
export function options(M,v){
  const us=v.units.filter(u=>!u.side&&surface(u))
  const foes=v.units.filter(u=>u.side&&surface(u)&&(!v.fog||M.explored(v,u)))
  const lord=us.find(u=>u.type==='leader')
  if(!lord)return
  const risky=foes.filter(t=>M.distance(t,lord)<=M.stats(t).reach+M.stats(t).mp)
  let open=0,royal=0,clean=0,possible=0,refresh=0,killer=0
  const craft=t=>!!M.economy?.quote(v,{kind:'economy',op:'craft',type:t})
  const fresh=v.bag.hourglass||v.bag.skyhorn||craft('skyhorn')
  for(const u of us){
    const rank=M.stats(u)
    for(const t of foes){
      const d=M.distance(u,t)
      if(!u.acted&&d<=rank.reach+u.mp)possible++
      if(d>rank.reach||!M.inReach(v,u,t,rank.reach))continue
      if(u.acted){if(fresh)refresh++;continue}
      for(const [i] of rank.attacks.entries()){
        const f=M.preview(v,u.id,t.id,i)
        if(!f)continue
        open++
        if(t.type==='leader')royal++
        if(!f.defender)clean++
        if(M.exchangeOdds(u,t,f).kill>.4)killer++
      }
    }
  }
  const ward=!v.commands[0].used&&v.commands[0].points>=M.commandTypes.ward.cost
  const hp=M.stats(lord).hp-lord.hp
  const close=us.some(u=>u.id!==lord.id&&M.distance(lord,u)===1)
  const available=t=>v.bag[t]||craft(t)
  return {open,royal,clean,possible,refresh,killer,ward:+!!ward,shield:+!!(ward&&risky.length),
    alarm:+!!risky.length,naked:+!!(risky.length&&!close),hurt:+(hp>=10),heal:+!!(hp>=10&&
      (available('potion')||available('daybreak')||available('aurora'))),
    wind:+!!(possible&&available('tailwind')),danger:+!!(risky.length&&!lord.acted&&lord.mp),
    reserves:+!!(risky.length&&us.some(u=>!u.acted&&u.mp&&u!==lord)),omen:+(risky.length>=2)}
}
export function run(n){
  const plan=setup()
  assert.ok(plan.split==='search'&&Number.isInteger(n)&&n>0&&n<=plan.limit)
  console.log(root)
  const rt=runtime(),total={maps:0,seats:0,turns:0,all:{},lost:{},won:{}}
  try{
    for(let j=0;j<n;j++){
      const src=source(j),ref=control(src),{m}=src,ends=m.seats.map(()=>[])
      replay(rt.M,rt.mask,m,ref.data,(k,r,a)=>a.kind==='end',(v,a,i,k,r)=>{
        const opt=options(rt.M,v)
        if(opt)ends[k].push({i,r,opt})
      })
      save(root,'map-'+j,{j,stamp:src.stamp,control:ref.data.hash,ends},false)
      for(const [k,list] of ends.entries()){
        total.turns+=list.length;total.seats++
        const t=src.rows[k].b.win?total.won:total.lost
        t.seats=(t.seats??0)+1
        for(const key of Object.keys(list[0]?.opt??{})){
          const hits=list.filter(e=>e.opt[key]>0).length
          total.all[key]=(total.all[key]??0)+hits
          t[key]=(t[key]??0)+Number(!!hits)
        }
      }
      total.maps++
      if(j%12===11||j===2||j+1===n)console.log(JSON.stringify(total))
    }
    save(root,'summary-'+n,{revision,plan:digest(plan),total},false)
  }finally{rt.close()}
}
if(import.meta.main)run(Number(process.argv[2]??48))
