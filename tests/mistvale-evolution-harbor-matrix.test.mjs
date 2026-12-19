import {test} from 'node:test'
import assert from 'node:assert/strict'
import {offline} from './mistvale-browser.mjs'
import {families} from '../scripts/mistvale-evolution-harbor-family.mjs'
import {detail,divergence,page} from '../scripts/mistvale-evolution-harbor-matrix.mjs'

test('first divergence belongs to the selected seat and round',()=>{
  const baseline=[[1,3,{kind:'end'}],[0,3,{kind:'move'}]]
  const changed=[[1,3,{kind:'end'}],[0,3,{kind:'attack'}]]
  const describe=a=>a.kind
  assert.deepEqual(divergence(baseline,changed,0,describe),{at:1,round:3,before:'move',after:'attack'})
  assert.equal(divergence(baseline,structuredClone(baseline),0,describe),null)
  assert.throws(()=>divergence(baseline,changed,1,describe))
  assert.throws(()=>divergence(baseline,changed.slice(0,1),0,describe))
  changed[1][1]=4
  assert.throws(()=>divergence(baseline,changed,0,describe))
})

test('contact references real attack and supplies include only the controlled seat',()=>{
  const data={trace:[[1,2,{kind:'use',item:'elixir'}],[0,2,{kind:'move'}],[0,2,{kind:'use',item:'tailwind'}],
    [0,2,{kind:'attack',id:5,target:1}],[0,2,{kind:'economy',op:'build',type:'mill'}]]}
  const one={data,observations:[{value:{stage:'window',round:5,mode:'attack'}}]}
  const out={offset:3,actor:0,round:2,attacker:5,target:1,type:'archer',killed:true,hits:1,refills:1,horns:0,hp:6}
  const labels={action:a=>a.kind,unit:t=>t,title:a=>a.type??a.item}
  const card=detail(one,one,0,{out,six:{cash:0}},labels)
  assert.deepEqual(card.uses,{tailwind:1})
  assert.deepEqual(card.build,{mill:1})
  assert.deepEqual(card.windows,[[5,'attack']])
  assert.deepEqual([card.first,card.attack,card.step,card.six,card.out.hits,card.out.refills],[null,2,2,0,1,1])
  out.target=7
  assert.throws(()=>detail(one,one,0,{out},labels))
})

function fixture(){
  return [0,1,2,3].map((n,i)=>{
    const results={},contact={}
    for(const arm of ['base',...Object.values(families).flat()]){
      const win=arm==='base'?n===0||n===3:families.approach.includes(arm)?
        [[false,false,false],[true,false,false],[false,true,true],[true,true,true]][i][families.approach.indexOf(arm)]:n===1
      results[arm]={win,rounds:11+i,losses:3-i,hash:arm,timeout:false}
      contact[arm]={
        first:arm==='base'?null:{at:10,round:4,before:'move',after:'attack #12'},
        step:1,attack:3,out:null,in:null,six:0,windows:[],uses:{elixir:2},items:{},heroes:{},recruits:{},train:{},build:{}
      }
    }
    contact.surge.first.after='</script><script>window.untrusted=1</script>'
    return {seat:0,i:1300+i,index:i<2?43:51,players:i<2?4:2,fog:i<2?'off':'all',mode:'war',results,contact}
  })
}
test('offline comparison separates complementarity, aggregate and seat filters',async t=>{
  const html=page(fixture())
  assert.equal((html.match(/<script>/g)??[]).length,1)
  const p=await offline(t)
  if(!p)return
  await p.goto('about:blank')
  await p.setContent(html)
  const read=s=>p.locator(s).innerText()
  assert.equal(await p.evaluate(()=>window.untrusted),undefined)
  assert.match(await read('#count'),/4 张图 · 4 个席位/)
  assert.match(await read('#coverage'),/最多赢 2 席.*额外覆盖 1 席/)
  assert.match(await read('#approach'),/全胜\s*1\s*部分胜\s*2\s*全败\s*1/)
  assert.match(await read('#compare'),/第 4 轮 · 第 11 条/)
  assert.match(await read('#compare'),/疾风露 2/)
  assert.equal(await p.locator('#seat').inputValue(),'1301-0')
  await p.selectOption('#outcome','mixed')
  assert.equal(await p.locator('#seat option').count(),2)
  await p.click('#next')
  assert.equal(await p.locator('#seat').inputValue(),'1302-0')
  assert.equal(await p.locator('#next').isDisabled(),true)
  await p.click('#prev')
  await p.selectOption('#outcome','surge')
  assert.equal(await p.locator('#seat option').count(),1)
  assert.match(await read('#count'),/4 个席位/)
  await p.click('#saving')
  assert.match(await read('#compare'),/两人突击/)
  assert.equal(await p.locator('#seat').inputValue(),'1301-0')
  await p.selectOption('#players','2')
  assert.match(await read('#count'),/2 个席位/)
  await p.selectOption('#batch','43')
  assert.equal(await p.locator('#detail').isVisible(),false)
  assert.doesNotMatch(await read('#stats'),/NaN|Infinity/)
  await p.selectOption('#batch','later')
  await p.selectOption('#fog','all')
  assert.match(await read('#count'),/2 个席位/)
  await p.setViewportSize({width:390,height:844})
  await p.click('#shelter')
  await p.click('#opportunity')
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  assert.match(await read('#results'),/先遣扩编/)
})
