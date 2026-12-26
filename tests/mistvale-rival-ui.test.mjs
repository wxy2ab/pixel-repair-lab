// 对手模式 in a browser. The rivals think in threads, which a page from a folder on a disk cannot start, so the folder
// is served to this machine here. With MISTVALE_BUNDLE=1 the single-file edition does the same without a server.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {extname} from 'node:path'
import {offline,click,saved} from './mistvale-browser.mjs'

const bundled=process.env.MISTVALE_BUNDLE==='1',folder=new URL('../games/mistvale/',import.meta.url)
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'}
async function serve(t){
  if(bundled)return ''
  const server=createServer(async(request,answer)=>{
    const path=new URL(request.url,'http://localhost').pathname.slice(1)
    try{
      assert.match(path,/^(art\/)?[\w-]+\.\w+$/)
      const body=await readFile(new URL(path,folder))
      answer.writeHead(200,{'content-type':types[extname(path)]})
      answer.end(body)
    }catch{
      answer.writeHead(404)
      answer.end()
    }
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{
    server.closeAllConnections()
    server.close()
  })
  return `http://127.0.0.1:${server.address().port}/`
}
// Opens the page with a language and without waiting for animations, and keeps an eye on its threads.
async function visit(t,{mobile=false,site='',lang='zh'}={}){
  const page=await offline(t,mobile,site)
  if(!page)return
  await page.addInitScript(()=>{
    const Plain=Worker
    globalThis.threads={now:0,most:0}
    globalThis.Worker=class extends Plain{
      constructor(...a){super(...a);threads.most=Math.max(threads.most,++threads.now)}
      terminate(){if(!this.gone)threads.now--;this.gone=true;super.terminate()}
    }
  })
  await page.evaluate(lang=>localStorage.setItem('mistvale:prefs',JSON.stringify({lang,fast:true,swift:true})),lang)
  await page.reload()
  await page.waitForFunction(()=>window.MV?.board?.s&&MV.board.scale>0)
  return page
}
const key='mistvale:rival:v1',record=page=>saved(page,key)
const board=page=>page.evaluate(()=>{
  const {phase,reason,side,round,units,gold}=MV.board.s
  return {phase,reason,side,round,armies:gold.length,mine:units.filter(u=>!u.side).length}
})
const mine=page=>page.waitForFunction(()=>!MV.board.s.side&&document.querySelector('#actions [data-do=end]:enabled'),null,{timeout:60000})
const choose=async(page,name,index)=>page.locator(`dialog select[name=${name}]`).selectOption(String(index))
async function setup(page,seed,more){
  await click(page,'menu')
  await click(page,'rival')
  await page.locator('dialog [name=seed]').fill(String(seed))
  await page.locator('dialog [name=seed]').blur()
  for(const [name,index] of Object.entries(more??{}))await choose(page,name,index)
  await page.locator('dialog #draftmap').waitFor()
}
async function begin(page){
  await click(page,'embark')
  await page.locator('dialog .rival-table').waitFor()
}

test('The rivals plan while the player moves, and the match survives a reload',async t=>{
  const page=await visit(t,{site:await serve(t)})
  if(!page)return
  await setup(page,5,{rivals:1})
  assert.deepEqual(await page.locator('dialog [data-level]').evaluateAll(list=>list.map(e=>[e.dataset.level,e.disabled,e.getAttribute('aria-pressed')].join())),
    ['plain,false,false','archived,false,true','wide,false,false'])
  assert.equal(await page.locator('dialog [data-side]').count(),3)
  await begin(page)
  assert.deepEqual(await page.locator('.rival-table b').allTextContents(),['1 · 我方','2 · 绯红军','3 · 紫荆军'])
  assert.equal(await page.locator('.rival-table p').count(),0,'The openings stay secret')
  await page.locator('dialog .btn.gold').click()
  // The first turn is open at once, with a line on what the rivals are doing.
  assert.match(await page.locator('#actions .rival-mind').textContent(),/对手正在推演开局 \d+%/)
  // The threads start when the page has fetched the engine for them.
  await page.waitForFunction(()=>threads.now>1)
  const step=await page.evaluate(()=>{
    const {s}=MV.board,seen=JSON.stringify(s.fog)
    for(const u of s.units.filter(u=>!u.side))for(const p of MV.moves(s,u.id)){
      const v=structuredClone(s)
      if(MV.act(v,{kind:'move',id:u.id,x:p.x,y:p.y,z:p.z??0})&&JSON.stringify(v.fog)===seen)return {id:u.id,from:[u.x,u.y],to:{x:p.x,y:p.y,z:p.z??0}}
    }
  })
  const place=()=>page.evaluate(id=>{const u=MV.board.s.units.find(u=>u.id===id);return [u.x,u.y]},step.id)
  const walk=async()=>{
    await page.locator(`#roster [data-do="unit:${step.id}"]`).click()
    await page.evaluate(p=>MV.board.onTap(p),step.to)
    await page.waitForFunction(({id,to})=>MV.board.s.units.some(u=>u.id===id&&u.x===to.x&&u.y===to.y),step)
  }
  await walk()
  await click(page,'undo')
  assert.deepEqual(await place(),step.from)
  assert.equal((await record(page)).trace.length,0)
  await walk()
  await click(page,'end')
  await page.waitForFunction(()=>MV.board.s.round===2,null,{timeout:60000})
  await mine(page)
  const first=await record(page)
  assert.deepEqual([first.rival,first.over,first.setup.level,Object.keys(first.openings).join()],[1,false,'archived','1,2'])
  assert.ok(Object.values(first.thoughts).every(list=>list.length>=8))
  assert.equal(await page.locator('#actions .rival-mind').count(),0)
  assert.equal(await page.evaluate(()=>threads.now),1,'One thread is left to play')

  await page.reload()
  await mine(page)
  assert.deepEqual([await page.locator('#mission small').textContent(),(await board(page)).round],['对手模式 · 推演',2])
  assert.deepEqual(await record(page),first)
  await click(page,'end')
  await page.waitForFunction(()=>MV.board.s.round===3,null,{timeout:60000})
  await mine(page)
  const later=await record(page)
  assert.deepEqual([later.trace.slice(0,first.trace.length),later.openings],[first.trace,first.openings])

  // Another mode in between leaves the match where it is.
  await click(page,'menu')
  await click(page,'campaign')
  assert.equal(await page.evaluate(()=>threads.now),0)
  await click(page,'menu')
  assert.match(await page.locator('.rival-entry').textContent(),/继续/)
  await click(page,'rival')
  await click(page,'resumeRival')
  assert.equal((await board(page)).round,3)

  await click(page,'menu')
  await click(page,'resign')
  await click(page,'confirm')
  await page.locator('dialog.result').waitFor()
  assert.match(await page.locator('dialog.result').textContent(),/你认输了。第 3 回合结束，对手等级「推演」。/)
  const told=await page.locator('.rival-table p').allTextContents()
  assert.equal(told.length,2)
  for(const line of told)assert.match(line,/^[^A-Za-z]+ · 开局时自估胜算( \d\d?%|超过 99%|不到 1%)（推演 \d+ 盘）$/)
  assert.deepEqual((await saved(page,'mistvale:rival:record')).archived,[0,1,0])
  await click(page,'rivalAgain')
  await page.locator('dialog .rival-table').waitFor()
  const again=await record(page)
  assert.deepEqual([again.setup.config,again.trace.length],[first.setup.config,0])
  assert.notEqual(again.setup.salt,first.setup.salt)
})

for(const [lang,mobile] of [['zh',true],['en',false]])test('Three rivals before the player · '+lang+(mobile?' phone':''),async t=>{
  const page=await visit(t,{site:await serve(t),mobile,lang})
  if(!page)return
  if(!mobile)await page.setViewportSize({width:1024,height:700})
  await setup(page,424242,{rivals:2,order:1,mode:1,project:1})
  await page.locator('dialog [data-level=wide]').click()
  const wide=()=>page.evaluate(()=>[...document.querySelectorAll('dialog[open],dialog .content,#actions,#actions .btn,#actions .rival-mind,.rival-table>div')]
    .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.id||e.className))
  assert.deepEqual(await wide(),[])
  await begin(page)
  assert.deepEqual(await wide(),[])
  assert.equal(await page.locator('.rival-table small').filter({hasText:lang==='zh'?'正在推演':'Planning'}).count(),3)
  // The first rival waits for the player to be ready, so this page has no other way out.
  await page.keyboard.press('Escape')
  await page.locator('dialog .rival-table').waitFor()
  await click(page,'resume')
  await page.locator('#actions [data-do=hurry]').waitFor()
  assert.deepEqual(await wide(),[])
  // Everything else stays open while a rival plans, but nobody moves out of turn.
  await click(page,'menu')
  await click(page,'report')
  assert.equal(await page.locator('.army-report').count(),4)
  await click(page,'close')
  assert.equal((await board(page)).side,1)
  const before=Date.now()
  await click(page,'hurry')
  await mine(page)
  assert.ok(Date.now()-before<30000)
  const {trace,openings,thoughts}=await record(page)
  assert.deepEqual([trace.filter(a=>a.kind==='end').length,Object.keys(openings).length],[3,3])
  assert.ok(Object.values(thoughts).flat().length<300)
  assert.ok((await page.evaluate(()=>threads.now))<=1)
})

test('The board and the codex show how strong the Duskborn are in a match',async t=>{
  const page=await visit(t)
  if(!page)return
  // Their guards have 34 hit points in a match and 30 in the campaigns.
  const codex=async()=>{
    if(!await page.locator('dialog[open]').count())await click(page,'menu')
    await page.locator('dialog [data-do^="clan:"]').first().click()
    if(await page.locator('dialog [data-do="clan:1"].chosen').count()===0)await click(page,'clan:1')
    const entry=page.locator('dialog [data-do^="codex:infantry:"]'),line=(await entry.locator('small').first().textContent()).trim()
    await entry.click()
    const profile=await page.locator('dialog').textContent()
    await click(page,'close')
    return [line.match(/^HP (\d+)/)[1],/34/.test(profile)]
  }
  assert.deepEqual(await codex(),['30',false])
  await setup(page,31)
  if(bundled)await page.locator('dialog [data-level=plain]').click()
  await page.locator('dialog [data-side="0"]').selectOption({label:'暮影亡灵'})
  await begin(page)
  await page.locator('dialog .btn.gold').click()
  assert.deepEqual(await page.evaluate(()=>MV.board.s.units.filter(u=>!u.side&&u.type==='infantry').map(u=>[u.hp,MV.stats(u).name.zh])[0]),[34,'骸骨守卫'])
  assert.equal((await codex())[0],'34')
})

test('The page tells why a troop may not strike or be drilled',async t=>{
  const page=await visit(t)
  if(!page)return
  await setup(page,5)
  assert.equal(await page.locator('dialog select[name=pace] option:checked').textContent(),'每回合 3 次')
  if(bundled)await page.locator('dialog [data-level=plain]').click()
  await page.locator('dialog [data-side="0"]').selectOption({label:'暮影亡灵'})
  await begin(page)
  assert.match(await page.locator('dialog').textContent(),/补回移动点的部队算急行军，下回合才能攻击.*补给只送到己方据点 3 格以内/)
  await page.locator('dialog .btn.gold').click()
  // Nobody can brew a refill or stand beside an enemy in the first turn, so the board is set up by hand: a rider out of
  // breath next to a foe, and an archer in the middle of nowhere.
  const {rider,archer,foe}=await page.evaluate(()=>{
    const {s}=MV.board,of=type=>s.units.find(u=>!u.side&&u.type===type),rider=of('rider'),archer=of('archer'),foe=s.units.find(u=>u.side)
    const free=(u,ok)=>{
      const {w,h}=MV.mapOf(s)
      for(let i=0;i<w*h;i++){
        const p={x:i%w,y:Math.floor(i/w),z:0}
        if(!s.units.some(v=>MV.distance(v,p)===0)&&MV.canStand(s,p,u)&&ok(p))return p
      }
    }
    Object.assign(foe,free(foe,p=>MV.distance(p,rider)===1))
    Object.assign(archer,free(archer,p=>!MV.supplied(s,{...p,side:0})),{gear:'prism'})
    rider.rushed=true
    Object.assign(s.bag,{elixir:1,cloak:1})
    s.eco.sites[MV.mapOf(s).economy.plots.findIndex(p=>!p.home&&p.type==='academy')]={type:'academy',side:0,level:1,branch:0}
    for(const k in s.eco.stocks[0])s.eco.stocks[0][k]=20
    return {rider:rider.id,archer:archer.id,foe:{x:foe.x,y:foe.y,z:0}}
  })
  const pick=id=>page.locator(`#roster [data-do="unit:${id}"]`).click()
  await pick(rider)
  assert.equal(await page.locator('#details .first-strike').textContent(),'刚急行军赶到，下回合才能攻击')
  await page.evaluate(p=>MV.board.onTap(p),foe)
  assert.equal(await page.locator('#notice.show').textContent(),'刚急行军赶到，下回合才能攻击')
  await pick(archer)
  assert.equal(await page.locator('#details .first-strike').count(),0)
  await page.locator('[data-do=bag]').first().click()
  assert.match(await page.locator('dialog').textContent(),/不能换装：补给送不到这里，须在己方据点 3 格以内。/)
  assert.match(await page.locator('dialog .entry').filter({hasText:'疾风露'}).textContent(),/用后算急行军，下回合才能攻击。/)
  for(const name of ['unequip:prism','equip:cloak'])assert.ok(await page.locator(`dialog [data-do="${name}"]`).isDisabled(),name)
  await page.keyboard.press('Escape')
  await click(page,'orders')
  assert.match(await page.locator('dialog .entry').filter({hasText:'急行'}).textContent(),/恢复 3 点移动.*补到移动点的部队算急行军，下回合才能攻击。/)
  await page.keyboard.press('Escape')
  await click(page,'economy')
  await page.locator('dialog [data-eco="tab:train"]').click()
  assert.equal(await page.locator('dialog .eco-person .eco-alert').textContent(),'补给送不到这里，须在己方据点 3 格以内')
  const vigor=page.locator('dialog [data-course=vigor] button')
  assert.ok(await vigor.isDisabled())
  await page.locator(`dialog [data-eco="recipient:${rider}"]`).click()
  assert.deepEqual([await page.locator('dialog .eco-person .eco-alert').count(),await vigor.isDisabled()],[0,false])
  assert.match(await page.locator(`dialog [data-eco="recipient:${archer}"]`).getAttribute('class'),/eco-remote/)
})

test('A page from a disk, a whole match and its result',async t=>{
  const page=await visit(t)
  if(!page)return
  await setup(page,1173055555)
  const levels=await page.locator('dialog [data-level]').evaluateAll(list=>list.filter(e=>!e.disabled).map(e=>e.dataset.level))
  assert.deepEqual(levels,bundled?['plain','archived','wide']:['plain'])
  assert.equal(await page.locator('dialog .muted').filter({hasText:'后台线程'}).count(),bundled?0:1)
  if(bundled)await page.locator('dialog [data-level=plain]').click()
  await begin(page)
  await page.locator('dialog .btn.gold').click()
  assert.equal(await page.locator('#actions .rival-mind').count(),0)
  // A player who does nothing at all loses to the strong AI long before the time is up.
  for(let i=0;i<25&&(await board(page)).phase==='playing';i++){
    const {round}=await board(page)
    await click(page,'end')
    await page.waitForFunction(round=>MV.board.s.phase!=='playing'||MV.board.s.round>round&&!MV.board.s.side&&document.querySelector('#actions [data-do=end]:enabled'),round,{timeout:60000})
  }
  await page.locator('dialog.result').waitFor()
  assert.deepEqual([(await board(page)).phase,(await board(page)).reason],['lost','fallen'])
  assert.equal(await page.locator('dialog.result h2').textContent(),'战败')
  assert.match(await page.locator('.rival-table').textContent(),/我方.*出局.*绯红军.*在场.*见招拆招/s)
  // The result names the blow that decided the match.
  const [verdict,...more]=await page.locator('dialog.result .verdict').allInnerTexts()
  assert.deepEqual(more,[])
  assert.match(verdict,/^第 \d+ 回合 · 我方\n出局 · \S+击败领主「\S+」，余下 \d+ 支部队溃散$/)
  assert.deepEqual((await saved(page,'mistvale:rival:record')).plain,[0,1,0])
  // It is over after a reload too, and still counts once.
  await page.reload()
  await page.locator('dialog.result').waitFor()
  assert.deepEqual(await page.locator('dialog.result .verdict').allInnerTexts(),[verdict])
  assert.deepEqual((await saved(page,'mistvale:rival:record')).plain,[0,1,0])
  await click(page,'close')
  assert.equal(await page.locator('#actions [data-do=result]').count(),1)
  // A record from a file, whole and damaged.
  const match=await record(page)
  const load=async(raw,blanks=0)=>{
    await click(page,'menu')
    await page.locator('#savefile').setInputFiles({name:'match.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw)+' '.repeat(blanks))})
  }
  await load({...match,trace:match.trace.slice(1)})
  await page.locator('dialog .muted').filter({hasText:'无法载入该存档'}).waitFor()
  await click(page,'close')
  assert.deepEqual(await record(page),match)
  const end=match.trace.findIndex((a,i)=>i&&a.kind==='end')
  // Four armies fill more than half a megabyte in a long match.
  await load({...match,over:false,counted:undefined,trace:match.trace.slice(0,end+1)},900000)
  assert.match(await page.locator('dialog.confirm p').first().textContent(),/回合 2。确认替换「对手模式」进度/)
  await click(page,'confirm')
  await mine(page)
  assert.deepEqual([(await board(page)).round,(await board(page)).phase],[2,'playing'])
  // The finished match has been kept, though its slot has another one now. All that are kept leave as one file.
  const kept=async()=>{
    await click(page,'menu')
    await click(page,'rival')
    const [file]=await Promise.all([page.waitForEvent('download'),page.locator('dialog [data-do=exportRivals]').click()])
    const {rival,matches}=JSON.parse(await readFile(await file.path(),'utf8'))
    assert.deepEqual([rival,file.suggestedFilename()],[1,`Mistvale-Rival-${matches.length}-matches.json`])
    return matches
  }
  const [whole,...rest]=await kept()
  assert.deepEqual(rest,[])
  assert.ok(whole.kept>=match.started)
  for(const k of ['started','over','setup','openings','trace','thoughts'])assert.deepEqual(whole[k],match[k],k)
  await click(page,'close')
  // So is a match that the player gives up after two rounds, but not one that has hardly begun.
  const ends=match.trace.flatMap((a,i)=>a.kind==='end'?[i]:[])
  for(const [later,rounds] of [[1,1],[2,2]]){
    await load({...match,started:match.started+later,over:false,counted:undefined,trace:match.trace.slice(0,ends[2*rounds-1]+1)})
    await click(page,'confirm')
    await mine(page)
    assert.equal((await board(page)).round,rounds+1)
  }
  await click(page,'menu')
  await click(page,'rival')
  await click(page,'embark')
  await click(page,'confirm')
  await page.locator('dialog .btn.gold').click()
  assert.deepEqual((await kept()).map(m=>[m.started-match.started,m.over]),[[0,true],[2,false]])
})
