import assert from 'node:assert/strict'
import test from 'node:test'
import { offline } from './mistvale-browser.mjs'

test('scouting hides uncharted terrain, guards, supplies and targets across the secondary panels', async t => {
  const page = await offline(t)
  if (!page) return
  const result = await page.evaluate(() => {
    const s = MV.createExpedition({mode:'mixed', seed:2026, fog:'all'})
    const map = MV.mapOf(s)
    const known = p => MV.explored(s,p)
    const dialog = document.createElement('div')
    const ui = {
      s, dialog, T:(_,en)=>en, L:t=>t.en, icon:()=>'', token:()=>'', portrait:()=>'', army:String,
      box:(_,title,content)=>{ dialog.innerHTML=content }, bind:()=>{},
      btn:(id,text)=>'<button data-do="'+id+'">'+text+'</button>',
      layerName:p=>{ if (!known(p)) throw Error('Hidden terrain requested'); return 'terrain' }
    }
    const all = selector => [...dialog.querySelectorAll(selector)]
    function brief(m,state=s) {
      dialog.innerHTML = MV.chapterBrief({...ui,s:state},m)
      return all('.atlas-raster img').map(el=>el.src).join('|')
    }
    // The same chapter may already be cached by the guard editor or a legacy save.
    const full = brief(map,{chapter:s.chapter})
    const masked = brief(map)
    const deployment = all('.atlas-signal.foe').length
    const supplies = all('.atlas-signal.loot').length
    const altered = structuredClone(map)
    for (const layer of altered.layers) {
      layer.tiles = layer.tiles.map((row,y)=>[...row].map((tile,x)=>
        known({x,y,z:layer.z}) ? tile : tile==='w'?'v':'w').join(''))
    }
    const same = masked === brief(altered)
    const previous = full !== masked && full === brief(map,{chapter:s.chapter})
    const unit = s.units.find(u=>!u.side && u.type!=='leader')
    const before = JSON.stringify(s)
    const field = MV.planField(s,unit)
    MV.showFormation(ui,unit)
    const safe = field.cells.every(c=>known(c) && c.danger.every(id=>known(s.units.find(u=>u.id===id)))) &&
      field.targets.every(known) && all('[data-plan=target] option').length===1
    MV.showEconomy(ui,'map')
    const sites = all('[data-site]').length
    const visibleSites = MV.townSites(s).filter(known).length
    const visibleLoot = map.loot.filter(known).length
    const guard = MV.wildUnits(s).find(u=>!known(u))
    const guards = MV.wildList(ui)
    MV.showPuzzle(ui)
    const hidden = map.puzzles.find(p=>!known(p))
    const locate = '[data-puzzle="locate:'+hidden.id+'"]'
    const uncharted = !dialog.querySelector(locate)
    MV.showPuzzle(ui,hidden.id)
    const hint = !dialog.querySelector(locate) && dialog.textContent.includes('Scout')
    const unchanged = before===JSON.stringify(s)
    MV.revealFog(s,null,[],guard)
    MV.revealFog(s,null,[],hidden)
    MV.showPuzzle(ui,hidden.id)
    const discovered = !!dialog.querySelector(locate) && MV.wildList(ui).includes('wild:'+guard.wild)
    return {same, previous, deployment, supplies, sites, safe, guards, uncharted, hint, unchanged, discovered,
      total:MV.townSites(s).length, loot:map.loot.length, visibleSites, visibleLoot}
  })
  assert.ok(result.same && result.previous && result.safe && result.unchanged)
  assert.equal(result.deployment,0)
  assert.ok(result.supplies>0 && result.supplies<result.loot)
  assert.ok(result.sites>0 && result.sites<result.total)
  assert.equal(result.supplies,result.visibleLoot)
  assert.equal(result.sites,result.visibleSites)
  assert.equal(result.guards,'')
  assert.ok(result.uncharted && result.hint && result.discovered)
})
