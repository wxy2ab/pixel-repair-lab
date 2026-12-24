import { test } from 'node:test'
import assert from 'node:assert/strict'
import { events, groups, notebook, photograph, stamps } from '../games/firefly-glen/stamps'
import { startStory } from '../games/firefly-glen/story'
import { act, dayOf, seasonOf, step, DAY, HOUR } from '../src/web/minigames/firefly-glen/glen'
import { newSlot } from '../games/firefly-glen/archive'

test('stamp collection uses unique bilingual entries and never awards a preview or a near visit', () => {
  assert.equal(stamps.length,101)
  assert.equal(new Set(stamps.map(s=>s.id)).size,stamps.length)
  for (const s of stamps) {
    assert.ok(groups[s.group] && s.title.en && s.title.zh)
    if (/^(guest|omen|god)-/.test(s.id)) assert.ok(s.secret)
  }
  const g=startStory(50), seed=g.rng
  const visit={type:'god',god:1,state:'near',called:false,gift:''} as const
  events(g,[visit])
  assert.deepEqual(notebook(g).stamps,{})
  events(g,[{...visit,state:'here'}])
  assert.deepEqual(Object.keys(notebook(g).stamps),['god-1'])
  assert.equal(g.rng,seed)
})

test('a real kite and a night photo keep their first date without consuming another random number', () => {
  const g=startStory()
  for(let i=0;i<DAY && !g.wishes.some(q=>q.open && q.def==='kite');i++) step(g)
  const w=g.wishes.find(q=>q.open && q.def==='kite')!
  assert.ok(w)
  assert.ok(act(g,{type:'cast',kind:'breeze',who:w.who,x:w.x,z:w.z}))
  const seed=g.rng, batch=g.events.splice(0)
  events(g,batch)
  const b=notebook(g)
  const date={chapter:1,day:dayOf(g),season:seasonOf(g)}
  for (const id of ['cast-breeze','grant','kite']) assert.deepEqual(b.stamps[id],date)
  photograph(g)
  assert.ok(!Object.hasOwn(b.stamps,'night'))
  g.t+=DAY-(g.t%DAY)+20*HOUR
  events(g,batch)
  photograph(g)
  assert.deepEqual(b.stamps.kite,date)
  assert.equal(b.stamps.night?.day,date.day+1)
  assert.equal(g.rng,seed)
})

test('routine snapshots rotate without removing the six story portraits', async () => {
  const slot=await newSlot('story',startStory(50))
  const photo={src:'data:image/jpeg;base64,/9j/2Q==',season:0,day:1,hour:9}
  const ends=[12,20,28,36,43,50]
  for (const [i,chapter] of ends.entries()) slot.saves.keepPhoto({...photo,chapter,words:{key:'life:windYear'+(i+1),who:[]}})
  for (let i=0;i<15;i++) slot.saves.keepPhoto({...photo,chapter:50,words:{key:'life:love',who:[0,1]}})
  assert.equal(slot.saves.readAlbum().length,12)
  assert.deepEqual(slot.saves.readAlbum().slice(0,6).map(p=>p.chapter),ends)
})
