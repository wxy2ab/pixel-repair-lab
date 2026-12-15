import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {schedule} from '../scripts/mistvale-v12b-maps.mjs'
import {extract,page,tally} from '../scripts/report-mistvale-v12b.mjs'

const rows=label=>schedule(label,false,1).map(({i,config,seat})=>({
  i,config,seat,plan:'secret-plan',score:'internal-value',
  result:{winner:seat===1?null:0,reason:seat===1?'timeout':'expedition',
    losses:Array(config.sides??2).fill(0),rounds:5}
}))
const log=rows=>rows.map(row=>JSON.stringify(row)).join('\n')+'\n'

test('A four-way draw contributes three V11 draws and a V11 win also contributes two V11 losses',()=>{
  const results=tally([
    {seat:3,winner:1,losses:[1,0,2,3]},
    {seat:2,winner:null,losses:[0,1,0,1]},
    {seat:1,winner:1,losses:[2,1,1,1]}
  ])
  assert.deepEqual(results,[
    {entries:3,wins:1,draws:1,losses:1,deaths:4,lossless:0},
    {entries:9,wins:1,draws:3,losses:5,deaths:9,lossless:1}
  ])
})

test('The V12.2 report rejects omitted seats, duplicate entries, changed maps and invalid results',()=>{
  const games=rows('melee')
  assert.throws(()=>extract('melee',log(games.slice(1))),/Missing games/)
  assert.throws(()=>extract('melee',log([games[1],...games.slice(1)])),/duplicate seat/)
  const first=games[0]
  first.config={...first.config,seed:1}
  assert.throws(()=>extract('melee',log(games)),/opening/)
  first.config=games[1].config
  first.result.winner=first.config.sides
  assert.throws(()=>extract('melee',log(games)),/Invalid winner/)
  first.result.winner=0
  first.result.losses.pop()
  assert.throws(()=>extract('melee',log(games)),/Invalid casualty counts/)
})

test('Offline output renders public results only and retains selections across language changes',()=>{
  const duel=rows('duel'),melee=rows('melee')
  const html=page(log(duel),log(melee))
  assert.doesNotMatch(html,/secret-plan|internal-value|<script src=/)
  const button=value=>({value,setAttribute(){}})
  const elements=Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(([,id])=>[id,{}]))
  const {nav,filters,count,scoreboard,maps,language,reset,empty}=elements
  nav.children=[2,3,4].map(button)
  nav.setAttribute=()=>{}
  const document={documentElement:{},getElementById:id=>elements[id]}
  runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],{document})
  assert.ok(count.textContent.endsWith(duel.length+' 局'))
  const select=(id,value)=>filters.onchange({target:{id,value}})
  for(const n of [3,4]){
    nav.onclick({target:{closest:()=>button(n)}})
    assert.ok(count.textContent.endsWith(melee.filter(g=>g.config.sides===n).length+' 局'))
  }
  for(const [id,value] of Object.entries({mode:'city',victory:'eliminate',fog:'all',budget:'1+1',seat:'0',outcome:'win'})){
    select(id,value)
  }
  const expected=melee.filter(({config:c,seat})=>c.sides===4&&c.mode==='city'&&c.victory==='eliminate'&&
    c.fog==='all'&&c.townLimits?.actions===1&&seat===0)
  assert.ok(expected.length)
  assert.equal(maps.innerHTML.match(/class="match"/g).length,expected.length)
  language.onclick()
  assert.ok(count.textContent.endsWith(expected.length+' games'))
  assert.match(scoreboard.innerHTML,/100%/)
  select('outcome','loss')
  assert.equal(empty.hidden,false)
  assert.doesNotMatch(scoreboard.innerHTML,/NaN|Infinity/)
  reset.onclick()
  assert.equal(empty.hidden,true)
})
