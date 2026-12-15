import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {schedule} from '../scripts/mistvale-v12c-maps.mjs'
import {extract,page,tally} from '../scripts/report-mistvale-v12c.mjs'

function trials(split){
  return schedule(split).map(g=>({
    ...g,score:'hidden-score',plan:'hidden-plan',
    result:{winner:split==='baseline'?null:g.seat,reason:split==='baseline'?'timeout':'expedition',
      losses:Array(g.config.sides??2).fill(0),rounds:6}
  }))
}
const log=rows=>rows.map(r=>JSON.stringify(r)).join('\n')+'\n'
const current=log(trials('test')),prior=log(trials('baseline').reverse())

test('Every V11 seat is grouped by the faction it actually commands',()=>{
  const rows=extract(current,prior)
  for(const sides of [2,3,4]){
    const games=rows.filter(g=>g.sides===sides)
    const [challenger,opponents]=tally(games)
    assert.ok(games.length)
    assert.equal(challenger.wins,games.length)
    assert.equal(opponents.losses,(sides-1)*games.length)
    for(let r=0;r<6;r++){
      const [a,b]=tally(games,false,r)
      assert.equal(a.entries,games.filter(g=>g.race===r).length)
      assert.equal(b.entries,(sides-1)*a.entries)
    }
  }
})

test('Paired comparisons reuse exactly the same opening and seat with both controller versions',()=>{
  const games=extract(current,prior)
  const seed=JSON.parse(prior.split('\n')[0]).config.seed
  assert.ok(games.find(g=>g.seed===seed).prior)
  const [a,b]=tally(games,true)
  assert.equal(a.entries,schedule('baseline').length)
  assert.equal(a.entries,b.entries)
  assert.equal(a.wins,b.draws)
  const multiseat=[
    {seat:3,race:4,races:[0,1,2,4],winner:2,losses:[2,1,0,3],prior:{winner:3,losses:[1,2,3,0]}},
    {seat:1,race:4,races:[0,4,2,1],winner:1,losses:[0,0,0,0]}
  ]
  const [newer,old]=tally(multiseat,true,4)
  assert.deepEqual([newer.entries,newer.losses,newer.deaths],[1,1,3])
  assert.deepEqual([old.entries,old.wins,old.lossless],[1,1,1])
  const [,v11]=tally(multiseat,false,2)
  assert.deepEqual([v11.entries,v11.wins,v11.lossless],[2,1,1])
})

test('A changed, duplicate, missing or malformed game invalidates the report',()=>{
  const rows=trials('baseline')
  assert.throws(()=>extract(current,log(rows.slice(1))),/Missing baseline/)
  assert.throws(()=>extract(current,log([rows[1],...rows.slice(1)])),/duplicate seat/)
  const changed=change=>log([{...rows[0],...change},...rows.slice(1)])
  assert.throws(()=>extract(current,changed({config:{...rows[0].config,size:0}})),/Changed opening/)
  assert.throws(()=>extract(current,changed({openingHash:'other'})),/Different starting positions/)
  assert.throws(()=>extract(current,changed({terrainHash:'other'})),/Different terrain/)
  assert.throws(()=>extract(current,changed({result:{...rows[0].result,winner:4}})),/Invalid winner/)
  assert.throws(()=>extract(current,changed({result:{...rows[0].result,losses:[]}})),/casualty/)
})

test('Portable analysis keeps map filters, excludes controller internals and switches comparison groups',()=>{
  const html=page(current,prior)
  assert.doesNotMatch(html,/hidden-score|hidden-plan|<script src=/)
  const button=value=>({value,setAttribute(){}})
  const elements=Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(([,id])=>[id,button()]))
  const {nav,filters,count,scoreboard,maps,language,reset,empty,paired,direct,breakdown,scenarios}=elements
  nav.children=[2,3,4].map(button)
  const document={documentElement:{},getElementById:id=>elements[id]}
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{document})
  const select=(id,value)=>filters.onchange({target:{id,value}})
  for(const n of [2,3,4]){
    nav.onclick({target:{closest:()=>button(n)}})
    assert.ok(count.textContent.endsWith(schedule('test').filter(g=>(g.config.sides??2)===n).length+' 局'))
    assert.match(breakdown.innerHTML,/V11/)
  }
  select('fog','all')
  select('budget','1+1')
  const expected=schedule('test').filter(({config:c})=>c.sides===4&&c.fog==='all'&&c.townLimits?.actions===1)
  assert.ok(expected.length)
  assert.equal(maps.innerHTML.match(/class="match"/g).length,expected.length)
  paired.onclick()
  assert.match(breakdown.innerHTML,/V12\.2/)
  assert.match(scenarios.innerHTML,/V12\.2/)
  language.onclick()
  assert.ok(count.textContent.endsWith(expected.length+' games'))
  const before=breakdown.innerHTML
  select('outcome','loss')
  assert.equal(empty.hidden,false)
  assert.doesNotMatch(scoreboard.innerHTML,/NaN|Infinity/)
  assert.equal(breakdown.innerHTML,before)
  reset.onclick()
  direct.onclick()
  assert.equal(empty.hidden,true)
  assert.match(scenarios.innerHTML,/V11/)
})
