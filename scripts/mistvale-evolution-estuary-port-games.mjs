// Search-only branch coverage. A shot, a protection action or a scout move
// can guide sampling. Scores, winning seats and game lengths cannot.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,check as replay} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {home,game} from './mistvale-evolution-estuary-series.mjs'
import {field,formations} from './mistvale-evolution-estuary-force.mjs'
import {hidden} from './mistvale-evolution-estuary-hidden.mjs'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'
import {pack,cli,risk,opponent} from './mistvale-evolution-estuary-port-core.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['estuary-series','estuary-port-core','estuary-choose','estuary-force','estuary-hidden','cairn-arena',
    'cairn-public','delta-parity','beacon-orders','known-forts'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const sources=['029dcdf82d5fa58f1519994e251b5673d503824cafb21ee9dbc4c72cf513fee2',
  '5c33f2ce604efcc9247703a6cecf70187349dfe068cd665a3d4534e1168fb950',
  '90f08e037f05c1cd0b22096de6f1acb1560044b0345ba00b617df74137af31f9']
export function readSources(){
  return sources.map((key,i)=>{
    const dir=join(home,'series',key),plan=get(dir,'plan')
    assert.deepEqual([digest(plan),plan.split,plan.source,plan.opponent,plan.model,plan.options],
      [key,'search',risk().key,opponent,digest(risk().m),i===2?hidden:formations])
    assert.ok(plan.maps.every(t=>t.index>=94&&t.index<=105&&t.config.seed>0&&t.config.seed<0x80000000))
    const games=get(dir,'games'),summary=get(dir,'summary')
    assert.deepEqual([summary.key,summary.links,summary.repairs],[key,digest(games),0])
    return {key,dir,maps:plan.maps,games,shadow:i===2}
  })
}
const bucket=c=>[c.sides,c.fog,c.size].join('/')
function priority(arm,c){
  if(arm==='base')return 0
  const primary={wing:'fast',bank:'strike',anchor:'strike',screen:'protection',reach:'bow',flank:'shift'}
  return Number(!!c[primary[arm]])*8+Number(!!c.strike)*4+Number(!!c.screen)*2+Number(!!c.rally)
}
export function choose(databases,policy){
  const available=[]
  for(const db of databases){
    for(const map of db.maps){
      const arm=lookup(map.config,policy)
      if(Object.hasOwn(hidden,arm)!==db.shadow)continue
      for(const seat of map.seats){
        const stored=arm==='base'?null:seat
        const row=db.games.find(t=>t.i===map.i&&t.seat===stored&&t.arm===arm)
        assert.ok(row,'Missing training arm '+arm+' on '+map.i)
        const {counts,link}=row
        available.push({db,map,seat,stored,arm,link,counts,priority:priority(arm,counts)})
      }
    }
  }
  const chosen=[]
  function take(predicate){
    if(chosen.some(predicate))return
    const list=available.filter(predicate)
    if(!list.length)return
    // Highest coverage first, archive order breaks ties.
    const hit=list.sort((a,b)=>b.priority-a.priority)[0]
    chosen.push(hit)
  }
  for(const arm of new Set(available.map(t=>t.arm)))take(t=>t.arm===arm)
  for(const n of [2,3,4])take(t=>t.map.players===n)
  for(const f of ['all','off','partial'])take(t=>t.map.config.fog===f)
  for(const n of [3,4])take(t=>t.map.players===n&&t.map.config.fog==='all')
  assert.ok(chosen.length>0)
  return chosen
}

export function counts(one,seat){
  const orders=one.orders[seat],votes=one.observations.map(t=>t.value)
  for(const e of orders)assert.deepEqual(one.data.trace[e.offset],[seat,e.round,e.action])
  const number=k=>orders.filter(t=>t.stage==='command/'+k).length
  return {decisions:votes.length,windows:votes.filter(v=>v.stage==='window').length,
    midTurn:votes.filter(v=>v.stage==='window'&&v.at>0).length,forecasts:votes.filter(v=>v.stage==='shelter').length,
    intercept:number('intercept'),shots:orders.filter(t=>t.reason==='strike').length,
    scout:number('scout'),post:number('post'),outfit:number('outfit'),shelter:number('shelter')}
}
export function fixtures(bundle,verify=false,repeat=false){
  const {weights,key:packKey}=bundle
  const inputs=choose(readSources(),weights.policy)
  const plan={revision,packKey,sources,split:'search',
    cases:inputs.map(({db,map,seat,link,arm})=>[db.key,map.i,seat,arm,bucket(map.config),link])}
  const key=digest(plan),dir=join(bundle.folder,'games-'+key)
  write(dir,'plan',plan,verify)
  const M=native(),undo=installKnownForts(M),mask=observer(M),games=[]
  try{
    for(const {db,map,seat,stored,arm,link} of inputs){
      const entry=verified(db.dir,db.key,map,stored,arm)
      const {one,receipt}=entry
      assert.deepEqual([entry.link,one.data.repairs,lookup(map.config,weights.policy)],[link,[],arm])
      assert.deepEqual(replay(M,map,one,stored),receipt)
      const expected=verified(db.dir,db.key,map,null,'base')
      assert.equal(one.data.combat,expected.one.data.combat)
      if(repeat){
        const rebuilt=game(M,mask,map,seat,(M,ctx,base,record)=>{
          let driver
          return v=>{
            if(!driver){
              const name=lookup(v.config,weights.policy)
              assert.equal(name,arm)
              driver=field(M,ctx,base,record,weights.risk,name==='base'?null:weights.options[name])
            }
            return driver(v)
          }
        })
        assert.equal(digest(rebuilt),digest(one))
      }
      const stats=counts(one,seat)
      console.log(map.i,seat,arm,JSON.stringify(stats))
      games.push({map,index:map.index,seat,arm,key,link,stats,game:one})
    }
  }finally{mask.close();undo()}
  const rows=games.map(({map,index,seat,arm,link,stats,game})=>({index,i:map.i,seat,arm,link,stats,
    players:map.players,fog:map.config.fog,size:map.config.size,hash:game.data.hash}))
  write(dir,'rows',rows,verify)
  write(dir,'summary',{key,hash:digest(rows),promotion:false},verify)
  return {key,dir,games}
}
if(import.meta.main){
  const {input,demoMode,verify,repeat}=cli(),bundle=await pack(input,demoMode,verify)
  console.log(fixtures(bundle,verify,repeat).dir)
}
