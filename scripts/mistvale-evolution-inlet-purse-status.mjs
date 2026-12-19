// Read-only diagnostics. Development games contribute file counts only.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
const versions={
  policy:'purse/57c769399ac429ab8e7f6b81e570ce58b18c06b965f3233fc45408e8ca0d8428',
  search:'purse-reserve/c428b06b9a24fba86ab8983fad311ac85b77d9dbc41430c4a4e5775f32b94218',
  stream:'purse-stream/d2f1c881bc91e65856b5329c9080a7edb73ad656a0f9b346d4e5fd2d420fd446',
  shadow:'purse-switch/cc061881976ad8c87d9d74e061a8a7b858c70b3491fb59aaa7843966d2060107',
  lessons:'lessons/22f5a1f3aae9066d3f45f65f12eb7f12df9b73a5f0a0e3ba216b063929affbcc',
  retry:'gap-retry/1ea8f7e15b102a9c37398c0fdd6eb6ec6be1202b12a7bc1e03dc1127d2f0bbd8',
  match:'../inlet-purse-match/ce9a52557addd7fd6a340a7a4af772b2a307b4ba2f11317fb738a83a7b9d6cfc'
}
const dir=k=>join(home,versions[k])
function last(d,kind){
  const names=readdirSync(d).filter(n=>n.startsWith(kind+'-')&&/^\w+-\d+\.json$/.test(n))
  assert.ok(names.length,'No closed records in '+d)
  const n=Math.max(...names.map(s=>Number(s.slice(kind.length+1,-5))))
  return get(d,kind+'-'+n)
}
export function diagnosis(rows){
  const groups={}
  for(const [name,sample] of Map.groupBy(rows,t=>t.rule+'/'+(t.invest.actions===1?'one':'many'))){
    const count=f=>sample.filter(f).length
    const wins=k=>count(t=>t.y[k].win)
    const routes=Object.fromEntries([...Map.groupBy(sample,t=>t.a.mixed)].map(([k,ts])=>[k,ts.length]))
    const solved=count(t=>Object.values(t.results).some(y=>y.win))
    groups[name]={seats:sample.length,routes,singleRoute:Object.keys(routes).length===1,
      grid:wins('grid'),mixed:wins('mixed'),army:wins('army'),state:wins('state'),
      missedChoice:solved-wins('mixed'),noWinningRoute:sample.length-solved}
  }
  return groups
}
export function status(){
  const p=dir('policy'),a=last(p,'batch'),b=last(dir('search'),'batch'),rows=[]
  for(let n=200;n<=a.index;n++){
    const t=get(p,'batch-'+n),d=join(p,String(n),t.key),plan=get(d,'plan'),sample=get(d,'rows')
    assert.deepEqual([digest(plan),plan.split,plan.index,digest(sample)],[t.key,'search',n,t.hash])
    rows.push(...sample)
  }
  const policy=a.forward.all.policy,origin=dir('lessons'),retry=last(dir('retry'),'map')
  const stream=last(dir('stream'),'map'),shadow=last(dir('shadow'),'batch')
  const next='ready-'+(b.index+1)
  let automatic=null
  if(existsSync(join(dir('search'),next+'.json'))){
    const ready=get(dir('search'),next)
    const plan=get(join(dir('search'),String(b.index+1),ready.key),'plan')
    assert.deepEqual([digest(plan),plan.chain],[ready.key,digest(b)])
    automatic={index:plan.index,...plan.automatic}
  }
  const games=readdirSync(join(dir('match'),'games')).filter(n=>n.endsWith('-purse.json.gz')).length
  return {policy:{from:200,through:a.index,base:policy.base.wins,grid:policy.grid.wins,
    mixed:policy.mixed.wins,seats:policy.mixed.seats,byRule:diagnosis(rows)},
    shadow:{from:204,through:shadow.index,variants:shadow.forward},
    search:{from:201,through:b.index,automatic,bySchedule:Object.fromEntries(Object.entries(b.forward)
      .map(([k,s])=>[k,{games:s.final.games,solved:s.final.solved,improved:s.final.upgraded,capped:s.capped.solved}]))},
    polish:last(join(origin,'polish'),'visit').stats,
    gap:last(join(origin,'gap'),'map').stats,variety:last(join(origin,'variety'),'map').stats,
    retry:{maps:retry.j+1,attempted:retry.attempted,solved:retry.solved},newLimited:stream.total,
    development:{files:games,planned:get(join(home,'..','inlet-purse-panel'),'verified').fresh}}
}
if(import.meta.main)console.log(JSON.stringify(status(),null,2))
