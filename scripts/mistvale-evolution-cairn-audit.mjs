// Compute paired changes only inside one opponent + observer contract.
// The anchor confirmation reuses public controls. It is not an extra panel.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
const ids={
  series:'46b4394875d55bb9b330a887e7a9f6d95760e2d10f25bd9847b2a859ed693db5',
  public:'5c51651bea50db16aec24e6880a7530630acefbc18d9ddd12f361d0dee69ec8a',
  confirm:'86e87527b1c212646e22c95b2f04dcddc31883e113ab44ffcc0e47b30aa23f95',
  replicate:'f5092f46f112afbfe45c358e7d159ea7b0847b1ccef5c0a66ee3fff5eeac1c5c',
  league:'bbcb9c592f3b53896ba81fef0db94454a15e1ba719dda63f47c6f4f52ad66c8e'
}
function archive(name){
  const key=ids[name],dir=join(home,name,key)
  const plan=get(dir,'plan'),rows=get(dir,'rows'),summary=get(dir,'summary')
  assert.deepEqual([digest(plan),plan.split,summary.key,summary.hash],[key,'dev',key,digest(rows)])
  assert.equal(rows.length,name==='league'?432:216)
  const arms=Object.keys(summary.all.arms)
  const check=report(rows,arms)
  assert.deepEqual([check.all,check.byPlayers],[summary.all,summary.byPlayers])
  const source=name==='confirm'?'public':name
  for(const map of plan.maps){
    const base=verified(join(home,source,ids[source]),ids[source],map,null,'base')
    assert.ok(map.config.seed>=0x80000000&&map.config.seed<0xc0000000)
    for(const seat of map.seats){
      const r=rows.find(t=>t.i===map.i&&t.seat===seat)
      assert.deepEqual([r.index,r.players,r.fog,r.richness],[map.index,map.players,map.config.fog,map.config.richness])
      for(const a of arms){
        const {one,link}=a==='base'?base:verified(dir,key,map,seat,a)
        assert.equal(link,r.links[a])
        assert.equal(one.data.combat,base.one.data.combat)
        assert.deepEqual(one.data.repairs,[])
        assert.deepEqual(terminal(one.data,seat),r.results[a])
      }
    }
  }
  return {plan,rows}
}
export function groups(rows,arm='shield'){
  const stats=report(rows,['base',arm])
  const byFog=Object.fromEntries(Object.entries(Object.groupBy(rows,t=>t.fog)).map(([k,g])=>[k,{
    seats:g.length,base:g.filter(t=>t.results.base.win).length,candidate:g.filter(t=>t.results[arm].win).length,
    gained:g.filter(t=>!t.results.base.win&&t.results[arm].win).length,lost:g.filter(t=>t.results.base.win&&!t.results[arm].win).length
  }]))
  return {...stats,byFog}
}
export function audit(verify=false){
  const bag=Object.fromEntries(Object.keys(ids).map(k=>[k,archive(k)]))
  const {series,confirm,replicate,league}=bag,primary=bag.public
  assert.deepEqual(confirm.plan.maps,primary.plan.maps)
  assert.deepEqual(confirm.rows.map(t=>[t.i,t.seat,t.links.base]),primary.rows.map(t=>[t.i,t.seat,t.links.base]))
  const maps=[series,primary,replicate,league].flatMap(g=>g.plan.maps)
  assert.equal(maps.length,360)
  for(const f of [t=>t.i,t=>t.terrain,t=>t.config.seed])assert.equal(new Set(maps.map(f)).size,maps.length)
  for(const other of [replicate,league]){
    assert.deepEqual([other.plan.view,other.plan.recipe,other.plan.risk,other.plan.weights,other.plan.engine],
      [primary.plan.view,primary.plan.options.shield,primary.plan.source,primary.plan.weights,primary.plan.engine])
  }
  assert.equal(league.plan.baseline,'V13.12')
  const combined=groups([...primary.rows,...replicate.rows])
  const plan={ids,revision:version([import.meta.url,'mistvale-evolution-campaign-stats.mjs'])}
  const key=digest(plan),dir=join(home,'review',key)
  const table=[['对战组','对手','批次','地图','人数','迷雾','席位','走法','原胜','现胜','翻胜','丢胜','原超时','现超时','原回合','现回合','原损兵','现损兵','指令改变','原证据','本局证据']]
  for(const [k,{rows}] of Object.entries(bag))for(const t of rows){
    const b=t.results.base
    for(const [a,r] of Object.entries(t.results))if(a!=='base')table.push([k,k==='league'?'V13.12':'truce(base)',t.index,t.i,t.players,t.fog,
      t.seat,a,+b.win,+r.win,+(!b.win&&r.win),+(b.win&&!r.win),+b.timeout,+r.timeout,b.rounds,r.rounds,b.losses,r.losses,
      +(r.hash!==b.hash),t.links.base,t.links[a]])
  }
  const csv='\ufeff'+table.map(t=>t.join(',')).join('\r\n')+'\r\n'
  const summary={key,uniqueMaps:maps.length,pairs:table.length-1,hash:digest(csv),combined,
    first:groups(series.rows,'keep'),confirmation:groups(confirm.rows,'keep'),
    initial:groups(primary.rows),replication:groups(replicate.rows),league:groups(league.rows)}
  for(const [k,v] of Object.entries({plan,summary}))write(dir,k,v,verify)
  const file=join(dir,'逐局对照.csv')
  if(verify||existsSync(file))assert.equal(digest(readFileSync(file,'utf8')),summary.hash)
  else writeFileSync(file,csv,{flag:'wx'})
  console.log(JSON.stringify({key,n:summary.pairs,league:summary.league.all,combined:combined.all}))
}
if(import.meta.main)audit(process.argv.includes('--verify'))
