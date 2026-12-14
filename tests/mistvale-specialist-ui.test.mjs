import test from 'node:test'
import assert from 'node:assert/strict'
import { click, offline } from './mistvale-browser.mjs'

test('specialists have original cached battlefield sprites and portraits at all 36 ranks',async t=>{
  const page=await offline(t)
  if(!page)return
  const {frames,portraits,errors}=await page.evaluate(async()=>{
    const sprites=new Set(),faces=new Set(),errors=[]
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=32
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    const template=document.createElement('template')
    for(const type of MV.specialistUnits){
      const previous=[]
      for(const branch of [0,1,2]){
        const u={type,branch,side:0},id=type+'/'+branch
        const {image,rect}=MV.frameFor(u)
        if(image!==MV.frameFor({...u,side:1}).image)errors.push(id+' uncached')
        if(rect.join()!=='0,0,80,80')errors.push(id+' bounds')
        const rgba=image.getContext('2d').getImageData(0,0,80,80).data
        for(let i=0;i<80;i++){
          if([i,79*80+i,80*i,80*i+79].some(j=>rgba[j*4+3])){
            errors.push(id+' clipped')
            break
          }
        }
        ctx.clearRect(0,0,32,32)
        ctx.drawImage(image,...rect,0,0,32,32)
        const pixels=new Uint32Array(ctx.getImageData(0,0,32,32).data.buffer)
        if(pixels.filter(Boolean).length<200)errors.push(id+' empty')
        if(previous.some(old=>pixels.filter((n,i)=>n!==old[i]).length<30))errors.push(id+' indistinct')
        previous.push(pixels)
        sprites.add(pixels.join())
        template.innerHTML=MV.portrait(u)
        const src=template.content.querySelector('.portrait.specialist')?.style.backgroundImage.match(/data:image\/png;base64,[A-Za-z0-9+/=]+/)?.[0]
        if(!src){errors.push(id+' missing face');continue}
        const face=new Image()
        face.src=src
        await face.decode()
        if(face.naturalWidth!==96||face.naturalHeight!==96)errors.push(id+' portrait size')
        faces.add(src)
      }
    }
    return {frames:sprites.size,portraits:faces.size,errors}
  })
  assert.deepEqual(errors,[])
  assert.equal(frames,36)
  assert.equal(portraits,36)
})

function overflow(dialog){
  // The matchup table has its own horizontal scroller on small displays.
  return [dialog,...dialog.querySelectorAll('*:not(.match-scroll)')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1)
    .map(e=>[e.className,e.innerText?.slice(0,40)])
}
for(const lang of ['zh','en'])test('specialist tactics, ranks, clan counters and recruitment fit a 320px '+lang+' phone',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await page.setViewportSize({width:320,height:710})
  const entry=await page.evaluate(lang=>{
    const initial=MV.startClassic(2,1,2026),state=structuredClone(initial)
    state.gold[0]=200
    for(const key in MV.ecoStock(state))MV.ecoStock(state)[key]=30
    if(!MV.valid(state))throw Error('Invalid chapter')
    localStorage.setItem('mistvale:prefs',JSON.stringify({lang,fast:true}))
    localStorage.setItem('mistvale:campaign:v1',JSON.stringify({initial,state,landRules:2,atlas:3,version:1,log:[]}))
    return MV.heritagePlan(state).stages[0].name[lang]
  },lang)
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s?.chapter===2)
  const dialog=page.locator('dialog[open]')
  const tap=id=>click(page,id)
  const check=async()=>assert.deepEqual(await dialog.evaluate(overflow),[])
  await tap('menu')
  await tap('chronicles')
  await check()
  await tap('close')
  await tap('menu')
  await tap('clan:0')
  for(let race=0;race<6;race++){
    await tap('clan:'+race)
    const expected=await page.evaluate(({race,lang})=>({
      counter:MV.clans[race].counter[lang],
      types:MV.specialistsFor(race),
      size:MV.rosterFor(race).length+Number(race<2)
    }),{race,lang})
    assert.ok((await dialog.locator('.clan-counter').innerText()).includes(expected.counter))
    assert.equal(await dialog.locator('.lookup').count(),expected.size)
    assert.equal(await dialog.locator('.lookup .portrait.specialist').count(),2)
    await check()
    const type=expected.types[race===0?1:0],side=race===1?1:0
    for(const branch of [0,1,2]){
      await tap('codex:'+type+':'+side+branch)
      const tactic=await page.evaluate(({type,lang,branch})=>MV.unitTactic({type,branch})[lang],{type,lang,branch})
      assert.equal((await dialog.locator('.unit-tactic').innerText()).trim(),tactic)
      assert.equal(await dialog.locator('.portrait.specialist').count(),1)
      if(race===0){
        assert.equal(await dialog.locator('.attack-row .star').count(),1)
        assert.equal(await dialog.locator('.attack-row .blade').count(),1)
      }
      await check()
    }
    await tap('clan:'+race)
  }
  await tap('close')
  await tap('recruit')
  assert.ok((await dialog.locator('.specialist-note[data-unlocked=false]').innerText()).includes(entry))
  assert.equal(await dialog.locator('[data-do="hire:lamplancer"]').count(),0)
  await check()
  await tap('close')
  await tap('economy')
  await dialog.locator('[data-eco="tab:capital"]').tap()
  await dialog.locator('[data-eco="heritage:dawnBastion"]').tap()
  await tap('close')
  await tap('recruit')
  await tap('filter:0')
  assert.equal(await dialog.locator('.specialist-note[data-unlocked=true]').count(),1)
  assert.equal(await dialog.locator('.card .portrait.specialist').count(),2)
  await check()
  await tap('prospect:lamplancer:0')
  await check()
  await tap('filter:0')
  await tap('hire:lamplancer')
  await page.evaluate(()=>MV.board.onTap(MV.recruitCells(MV.board.s)[0]))
  await page.waitForFunction(()=>MV.board.s.units.at(-1).type==='lamplancer')
  assert.equal(await page.evaluate(()=>MV.valid(MV.board.s)),true)
})

test('the expedition preview follows each roster and opens the Duskborn field guide',async t=>{
  const page=await offline(t,true)
  if(!page)return
  await page.setViewportSize({width:320,height:640})
  const dialog=page.locator('dialog[open]')
  const tap=id=>click(page,id)
  await tap('menu')
  await tap('random')
  await dialog.locator('[name="seed"]').fill('2374')
  await dialog.locator('[data-mode="puzzle"]').tap()
  const preview=dialog.locator('.draft-roster')
  assert.equal(await preview.count(),0)
  await dialog.locator('[data-mode="war"]').tap()
  const races=await page.evaluate(()=>MV.scenarioOptions.race.map(race=>({
    name:MV.clans[race].name.zh,counter:MV.clans[race].counter.zh,
    units:MV.specialistsFor(race).map(type=>MV.stats({type,side:0}).name.zh)
  })))
  for(const {name,units,counter} of races){
    await dialog.locator('select[name="race"]').selectOption({label:name})
    await preview.locator('summary').tap()
    const text=await preview.innerText()
    for(const unit of units)assert.ok(text.includes(unit))
    assert.ok(text.includes(counter))
    assert.equal(await preview.locator('.portrait.specialist').count(),2)
    assert.deepEqual(await preview.evaluate(overflow),[])
  }
  await dialog.locator('select[name="race"]').selectOption({label:'暮影亡灵'})
  await tap('embark')
  await tap('close')
  await tap('menu')
  await tap('clan:1')
  assert.match(await dialog.locator('.people-trait').innerText(),/暮影亡灵/)
  await tap('close')
  await tap('recruit')
  await tap('filter:1')
  assert.equal(await dialog.locator('.specialist-note[data-unlocked=true]').count(),1)
  assert.equal(await dialog.locator('.recruit-pair').count(),await page.evaluate(()=>MV.rosterFor(1).length))
  await tap('prospect:mage:1')
  assert.match(await dialog.locator('.unit-tactic').innerText(),/归魂阵/)
})
