import test from 'node:test'
import assert from 'node:assert/strict'
import { offline } from './mistvale-browser.mjs'

test('critical and perfect strike playback uses the resolved damage and leaves both snapshots alone',async t=>{
  const page=await offline(t,true)
  if(!page)return
  const results=await page.evaluate(async()=>{
    const b=MV.board,rows=[]
    for(const result of ['crit','precision']){
      const before=MV.newGame(0,2026)
      Object.assign(before.units[6],{x:5,y:5})
      let events,after
      for(let seed=1;seed<=2048;seed++){
        before.rng=Math.imul(seed,2654435761)>>>0
        after=structuredClone(before)
        events=MV.act(after,{kind:'attack',id:3,target:7})
        if(events[0].impact===result)break
      }
      const saved=JSON.stringify([before,after,events])
      const effects=[]
      // Sample the first impact frame before any delayed browser frame or
      // subsequent arrow can age out the floating text.
      const play=MV.battleFX.play
      MV.battleFX.play=(board,ev,u,v,origin,tween,...modes)=>
        play(board,ev,u,v,origin,(duration,frame)=>{
          if(board.effect.kick)effects.push(board.effects.at(-1))
          return tween(duration,frame)
        },...modes)
      await b.animate(before,after,events,true,'闪避')
      MV.battleFX.play=play
      rows.push([events[0].impact,events[0].damage,effects[0]?.label,effects[0]?.theme,
        !b.effect&&b.s===after&&JSON.stringify([before,after,events])===saved])
    }
    return rows
  })
  for(const [i,[impact,label]] of [['crit','暴击'],['precision','会心一击']].entries()){
    const [kind,damage,caption,theme,intact]=results[i]
    assert.equal(kind,impact)
    assert.equal(theme,impact)
    assert.equal(caption,label+' −'+damage)
    assert.ok(intact)
  }
})

test('reduced motion keeps skill names, actual restored SP and damage for each lightning jump',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await page.emulateMedia({reducedMotion:'reduce'})
  const feedback=await page.evaluate(async()=>{
    document.documentElement.lang='en'
    const b=MV.board,labels=[],play=MV.battleFX.play
    MV.battleFX.play=(board,ev,u,v,origin,tween,...modes)=>
      play(board,ev,u,v,origin,async(duration,frame)=>{
        const {detail,label}=board.effects.at(-1)
        await tween(duration,frame)
        const {source,point,shake,still}=board.effect
        labels.push({detail,label,source,point,shake,still})
      },...modes)
    const before=MV.newGame(0,2026)
    before.units[1].sp=4
    const restore=structuredClone(before)
    const events=MV.act(restore,{kind:'skill',id:4,target:2,skill:'channel'})
    await b.animate(before,restore,events,true,'Miss')
    const s=MV.newGame(0,2026)
    Object.assign(s.units[5],{x:4,y:5})
    Object.assign(s.units[6],{x:5,y:5})
    s.hired=['kolan']
    MV.spawn(s,{x:2,y:5,z:0,side:0,type:'tempest',hero:{id:'kolan',origin:100,level:1,xp:0,talents:{}}})
    const after=structuredClone(s)
    const bolts=MV.act(after,{kind:'skill',id:s.units.at(-1).id,target:6,skill:'art_kolan'})
    await b.animate(s,after,bolts,true,'Miss')
    MV.battleFX.play=play
    return {labels,damage:bolts.filter(e=>e.kind==='skill').map(e=>e.damage),name:MV.skills.art_kolan.name.en}
  })
  const [channel,first,next]=feedback.labels
  assert.equal(channel.label,'SP +2')
  assert.equal(channel.detail,'Wellspring')
  assert.equal(first.detail,feedback.name)
  assert.equal(next.detail,feedback.name)
  assert.deepEqual(first.point,next.source)
  for(const [i,f] of [first,next].entries())assert.ok(f.label.endsWith('−'+feedback.damage[i]))
  assert.ok(feedback.labels.every(f=>f.still&&!f.shake))
})
