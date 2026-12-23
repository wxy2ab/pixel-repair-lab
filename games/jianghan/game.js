import {maxSeed,validSeed,randomSeed} from './seed.js'
import {cities,cityName,factionName,tr,esc,pop,regular} from './core.js'
import {newGame,order,advance,proceed,systems,continueCampaign} from './engine.js'
import {btn,num,panel,stat} from './ui.js'
import {icon,iconButton} from './icons.js'
import {scene,title,setup,date,names,tabName,intelligenceView} from './scenes.js'
import {draft,goals,guide,report,saveView,dispatches,finalCouncil,notices,to} from './council.js'
import {list,save,load,erase,decode} from './saves.js'
import {addChapter,compressStart,recoverStart} from './archive.js'
import {skyline} from './skyline.js'
import {review,frame} from './review.js'
import {regionalView,localGuide} from './districts.js'
import {briefing,question,topics,routes,proactive} from './advisor.js'
import {consultation,monthlyAdvice,followUp,draftCost} from './advisor-view.js'
import {fromPlan,proposed,applyProposal,itinerary} from './advisor-itinerary.js'

const app=document.getElementById('app')
const dialog=document.getElementById('window')
const input=document.getElementById('import')
const notice=document.getElementById('notice')
const lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'zh'
const config={player:'F1',scenario:'standard',seed:2,guidance:true,classic:false}
const moduleFor={city:'economy',build:'economy',tech:'economy',people:'politics',trade:'politics',diplomacy:'politics',army:'war',march:'war',explore:'adventure',quests:'adventure',relics:'adventure'}
const state={review:'military',map:false,zoom:1,cid:'C01',orders:[],ask:{topic:'now'},lesson:null}
let s=newGame({lang}), base=null, active=false, tab='',slots=[],local,noticeTimer,muted=true,sound,busy=false
let writes=Promise.resolve(),lastSaved=true,archive=[]
const current=()=>slots.find(r=>r.slot==='current')
const t=(...v)=>tr(s,...v)
const hasGame=()=>active&&s.phase==='plan'
function resetLocal(){local={economy:{},politics:{},war:{},adventure:{}}}
function notify(text,warning=false){
 const host=dialog.open?dialog:document.body
 host.append(notice)
 clearTimeout(noticeTimer)
 notice.textContent=text
 notice.className=warning?'warning':''
 notice.hidden=false
 noticeTimer=setTimeout(()=>{notice.hidden=true},warning?5500:2100)
}
function chime(long=false){
 if(muted||!window.AudioContext)return
 sound??=new AudioContext()
 if(sound.state==='suspended')sound.resume()
 for(const [i,hz] of (long?[392,523.25,587.33,784]:[523.25]).entries()){
   const o=sound.createOscillator(),g=sound.createGain(),when=sound.currentTime+i*.11
   o.type='sine';o.frequency.value=hz
   g.gain.setValueAtTime(.045,when);g.gain.exponentialRampToValueAtTime(.0001,when+(long?.8:.18))
   o.connect(g);g.connect(sound.destination);o.start(when);o.stop(when+1)
 }
}
function record(name=''){return {s,base:state.orders.length?base:null,orders:state.orders,cid:state.cid,name}}
function checkpoint(...extra){
 const copy=structuredClone(record())
 writes=writes.then(async()=>{
   if(extra.includes('start'))archive=addChapter(archive,await compressStart(copy))
   copy.archive=archive
   for(const k of [...extra,'current'])await save(k,copy)
   lastSaved=true
 }).catch(err=>{lastSaved=false;notify(err.message,true)})
 return writes
}
async function readSlots(){
 await writes
 try{slots=await list()}catch(err){notify(err.message,true)}
}
function setLanguage(value){
 if(!['zh','en'].includes(value))return
 s.lang=value
 if(base)base.lang=value
 render()
}
function setMuted(value){muted=value;render()}
window.stationGame={setLocale:setLanguage,setMuted}
function select(id){
 if(s.cities[id])state.cid=id
 resetLocal()
}
function myCity(){
 const c=s.cities[state.cid]
 return c?.owner===s.player?c:s.cities[s.factions[s.player].capital]||cities(s,s.player)[0]
}
function startPlanning(){
 state.orders=[]
 state.ask={topic:'now'}
 state.lesson=null
 resetLocal()
 if(s.phase==='plan'){
   const prev=state.cid
   state.cid=myCity()?.id||prev
   base=structuredClone(s)
 }else base=null
}
function restore(data){
 const locale=s.lang
 archive=data.archive||[]
 s=data.s;s.lang=locale
 active=true
 base=data.base??structuredClone(s)
 base.lang=locale
 state.orders=data.orders
 state.ask={topic:'now'}
 state.lesson=null
 state.map=false;state.zoom=1
 select(data.cid)
 tab=''
 render(true)
 checkpoint()
}
function send(o,label,advice){
 const copy=structuredClone(s)
 const error=order(copy,o)
 if(error){notify(error,true);return false}
 const name=o.city?cityName(s,o.city)+' · ':''
 const action=String(label||o.type).replace(/[<>]/g,'').trim().slice(0,95)
 state.orders.push({o:structuredClone(o),label:name+action,delta:copy.factions[s.player].cash-s.factions[s.player].cash,...(advice?{advice}:{})})
 s=copy
 notify(t('已列入本月政令','Order drafted'))
 checkpoint()
 return true
}
function undo(index){
 let work=structuredClone(base)
 const orders=[]
 for(const [i,v] of state.orders.entries()){
  if(index==='itinerary'?fromPlan(v):i===index)continue
  const next=structuredClone(work)
  if(order(next,structuredClone(v.o))){
    notify(t('后续政令依赖这一项，请先撤回','Undo the dependent order first')+' · '+v.label,true)
    return
  }
  orders.push({...v,delta:next.factions[s.player].cash-work.factions[s.player].cash})
  work=next
 }
 for(const k of ['guidance','manual','target','lang','counsel'])work[k]=s[k]
 state.orders=orders;s=work
 resetLocal()
 checkpoint()
}
function options(){
 return '<div class="stack"><div class="grid2">'+
 [to(s,'saves'),to(s,'help'),btn(icon(muted?'muted':'sound')+t('音效','Sound')+(muted?t('关',' off'):t('开',' on')),'sound'),
 btn(icon('full')+t('全屏','Fullscreen'),'full'),btn(t('English','中文'),'language'),btn((s.guidance?'✓ ':'')+t('新手引导','Hints'),'hints'),
 btn((s.manual?'✓ ':'')+t('亲自指挥','Manual battles'),'manual'),btn(t('回到标题','Title screen'),'title')].join('')+
 '</div><small>'+t(...names[s.scenario])+' · '+t('世界种子 ','World seed ')+s.seed+'　'+(lastSaved?t('进度自动保存在此设备','Autosaves on this device'):t('自动保存失败，请导出存档','Save failed. Export your game.'))+'</small></div>'
}
function content(key){
 const mod=moduleFor[key], c=s.cities[state.cid]
 if(mod)return localGuide(s,c,key)+systems[mod].view(s,state.cid,key,local[mod])
 switch(key){
   case 'itinerary':
     state.preview=proposed(s,state.orders)
     return itinerary(s,state.orders,state.preview)
   case 'skyline':return skyline(s,c,state.openingView)
   case 'district':return regionalView(s,c)
   case 'setup':return setup(s,config,!!current())
   case 'intel':return intelligenceView(s,c)
   case 'advisor':return consultation(s,state.cid,state.ask,state.orders)
   case 'letters':return dispatches(s,myCity())
   case 'goal':return '<div class="adv-goal">'+btn(icon('advisor')+t('请军师比较四条路线','Compare paths with the adviser'),'ask:strategy','active')+'</div>'+goals(s)
   case 'review':return review(s,state.review)
   case 'plan':return (state.lesson?.tab==='plan'?'':monthlyAdvice(s,state.cid,state.orders))+draft(s,state.orders)
   case 'report':return monthlyAdvice(s,state.cid,state.orders)+report(s,archive)
   case 'saves':return saveView(s,slots,active)
   case 'menu':return options()
   case 'help':return guide(s)
   case 'province':return '<div class="stack">'+cities(s,s.player).map(a=>'<div class="route row">'+btn(cityName(s,a.id),'home:'+a.id,'active')+
     stat(t('户口','Homes'),num(pop(a)))+stat(t('存粮','Grain'),num(a.grain))+stat(t('实兵','Regulars'),num(regular(a)))+
     btn(t('民政','City'),'manage:'+a.id,'push')+btn(t('委任','Delegate')+(a.auto?' ✓':''),'delegate:'+a.id,a.auto?'active':'')+'</div>').join('')+'</div>'
 }
 return ''
}
function interrupt(){
 let panelBody=''
 if(s.phase==='battle')panelBody=systems.war.battleView(s)
 if(s.phase==='asylum'){
  const v=s.request
  panelBody=panel(t('流亡来使','A house in exile'),'<p>'+factionName(s,v.id)+t(' 请求寄治。让出 ',' seeks refuge in ')+cityName(s,v.city)+t('，其后十二个月该城缴回三成税收。',' in return for 30% tax for twelve months.')+'</p>'+
    (proactive(s)?'<p class="good">'+t('军师建议谢绝。让出该城会失去直接管辖和安居月数。','The adviser suggests declining to retain direct control and the prosperity streak.')+'</p>':'')+
    '<div class="row">'+btn(t('收留','Accept'),'asylum:yes','primary')+btn(t('谢绝','Decline'),'asylum:no')+'</div>')
 }
 if(s.phase==='over')panelBody=finalCouncil(s)
 return '<div class="interrupt"><div class="interrupt-inner"><div class="row interruption-bar">'+icon('goal')+date(s)+'　'+factionName(s,s.player)+'<div class="push row">'+to(s,'saves')+to(s,'menu')+'</div></div>'+panelBody+'</div></div>'
}
function render(center=false){
 document.documentElement.lang=s.lang==='en'?'en':'zh-CN'
 const before=app.querySelector('.scroll-world')
 const saved=[before?.scrollLeft,before?.scrollTop]
 const pane=dialog.querySelector('.sheet-body')
 const pos=pane?.dataset.page===tab?pane.scrollTop:0
 const focus=document.activeElement?.dataset?.act
 const scroll=app.querySelector('.interrupt')?.scrollTop||0
 const strip=app.querySelector('.nav-strip')?.scrollLeft||0
 const prior=app.querySelector('.war-scroll')
 app.innerHTML=!active?title(s,current(),muted):s.phase==='plan'?scene(s,state,muted):interrupt()
 const viewport=app.querySelector('.scroll-world')
 if(viewport){
   const point=state.map?s.cities[state.cid]:null
   viewport.scrollLeft=center||!before?viewport.scrollWidth*(point?point.x/1060:.49)-viewport.clientWidth/2:saved[0]
   viewport.scrollTop=center||!before?viewport.scrollHeight*(point?point.y/840:.5)-viewport.clientHeight/2:saved[1]
   app.querySelector('.nav-strip').scrollLeft=strip
 }
 const page=app.querySelector('.interrupt')
 if(page&&!center)page.scrollTop=scroll
 const currentBoard=app.querySelector('.war-scroll')
 if(currentBoard&&prior)currentBoard.scrollLeft=prior.scrollLeft
 if(!tab){
   if(dialog.open)dialog.close()
   if(notice.parentNode===dialog)document.body.append(notice)
   return
 }
 const mod=moduleFor[tab]
 const label=tabName(s,tab)
 const related=mod?Object.keys(moduleFor).filter(k=>moduleFor[k]===mod):[]
 const heading=mod?cityName(s,state.cid)+' · '+label:label
 const body=(state.lesson?.tab===tab?followUp(s,state.lesson,state.orders):'')+content(tab)
 if(notice.parentNode===dialog)document.body.append(notice)
 dialog.className='sheet '+(tab==='menu'?'compact':'')+(mod?' module':'')
 dialog.innerHTML='<header class="sheet-head"><h2 id="window-title">'+(icon(tab==='itinerary'?'advisor':mod||tab==='advisor'?tab:tab==='saves'?'save':'plan'))+heading+'</h2>'+
 (mod?'<div class="row shortcuts">'+related.map(k=>btn(tabName(s,k),'tab:'+k,k===tab?'active':'')).join('')+'</div>':'')+
 iconButton('close','close',t('关闭','Close'))+'</header><div class="sheet-body" data-page="'+tab+'">'+body+'</div>'+
 (mod?'<div class="sheet-bottom">'+icon('cash',17)+num(s.factions[s.player].cash)+'　'+icon('grain',17)+num(myCity().grain)+'<div class="push row">'+
 (state.orders.length?btn(icon('back',16)+t('撤回','Undo'),'undo:'+(state.orders.length-1)):'')+
 btn(t('政令 ','Orders ')+state.orders.length,'tab:plan','active')+'</div></div>':'')
 dialog.append(notice)
 if(!dialog.open)dialog.showModal()
 const area=dialog.querySelector('.sheet-body')
 area.scrollTop=pos
 if(focus&&pane?.dataset.page===tab)Array.from(dialog.querySelectorAll('[data-act]')).find(n=>n.dataset.act===focus)?.focus({preventScroll:true})
}
function switchTab(id){
 if(!hasGame()&&!['menu','setup','help','saves'].includes(id))return
 state.lesson=null
 if(id==='advisor')state.ask={topic:'now'}
 if(id==='skyline')state.openingView=false
 if((['skyline','city','build','tech','army','people'].includes(id)||moduleFor[id]==='adventure')&&s.cities[state.cid].owner!==s.player)select(myCity().id)
 tab=id
}
function consult(action,index,text){
 const ask=state.ask
 if(!notice.classList.contains('warning'))notice.hidden=true
 const current=()=>briefing(s,ask.cid||state.cid,ask.topic==='strategy'&&ask.path?ask.path:ask.topic,state.orders)
 if(action==='go'||action==='draft'){
   if(tab!=='advisor'||ask.topic==='strategy')return false
   const context=current(),step=context?.steps[Number(index)]
   if(!step||!s.cities[step.city])return false
   if(action==='draft'){
     if(context.urgent.length||draftCost(s,step)===null)return false
     send(step.order,step.title,step.id)
   }else{
     select(step.city)
     state.map=step.tab==='intel'
     const mod=moduleFor[step.tab]
     if(mod&&step.local)local[mod]=structuredClone(step.local)
     switchTab(step.tab)
     state.lesson={tab:step.tab,title:step.title,how:step.how,count:state.orders.length,lang:s.lang}
     return true
   }
 }else if(action==='toggle'){
   s.counsel=!proactive(s)
   checkpoint()
   return false
 }else if(action==='track'){
   s.target=current().id
   checkpoint()
   notify(t('已设为当前志向','Ambition updated'))
 }else{
   if(action==='query')state.ask={...question(s,text),text}
   else if(action==='road')state.ask={topic:'strategy',path:current().id,cid:ask.cid}
   else if(action==='path'&&routes.includes(index))state.ask={topic:'strategy',path:index,cid:ask.cid}
   else if(topics.includes(action))state.ask={topic:action,cid:tab==='advisor'?ask.cid:undefined}
   else if(action!=='return')return false
   state.lesson=null
   tab='advisor'
 }
 const pane=dialog.querySelector('.sheet-body')
 if(pane)pane.scrollTop=0
 return false
}
async function settle(action,value){
 notice.hidden=true
 const prev=s, oldBattle=s.battle
 const next=structuredClone(s)
 if(action==='advance')advance(next)
 if(action==='sandbox')continueCampaign(next)
 if(action==='battle'){
   if(!systems.war.battleAction(next,value))return
   proceed(next)
 }
 if(action==='asylum')proceed(next,value==='yes')
 s=next
 const moved=s.month!==prev.month
 const freshBattle=s.phase==='battle'&&(!oldBattle||s.clashes.length!==prev.clashes.length||value==='battle:accept')
 startPlanning()
 tab=moved&&action!=='sandbox'?'report':''
 // Keep the new report off-screen until its buttons can accept input.
 await checkpoint(...(moved?['start']:freshBattle?['battle']:[]))
 render(moved||freshBattle)
 if(moved||freshBattle||s.phase==='over')chime(true)
}
async function handle(act,value,label){
 const [a,b,d]=act.split(':')
 const f=s.factions[s.player]
 let center=false
 if(a==='close'){tab='';state.lesson=null}
 else if(a==='language')return setLanguage(s.lang==='zh'?'en':'zh')
 else if(a==='sound'){
   if(window.stationGame.onSound)window.stationGame.onSound()
   else{muted=!muted;chime(true)}
 }else if(a==='full'){
   if(document.fullscreenElement)await document.exitFullscreen()
   else if(document.documentElement.requestFullscreen&&document.fullscreenEnabled)await document.documentElement.requestFullscreen()
   else notify(t('此浏览器可使用系统全屏或添加到主屏幕。','Use your browser’s full screen or Add to Home Screen.'))
 }else if(a==='new'){
   // The title can be clicked while the first IndexedDB read is in flight.
   await readSlots()
   tab='setup'
 }else if(a==='rules'){config.classic=!config.classic}
 else if(a==='begin'){
   const field=document.getElementById('world-seed')
   if(!field?.checkValidity()||!validSeed(field.valueAsNumber)){
     field?.focus()
     return notify(t('请输入 0 至 '+maxSeed+' 之间的整数。','Enter a whole number from 0 to '+maxSeed+'.'),true)
   }
   config.seed=field.valueAsNumber
   if(current()&&!confirm(t('新局将替换自动进度，手动存档保留。继续吗？','Replace autosave and keep manual slots?')))return
   await writes
   archive=[]
   s=newGame({...config,lang:s.lang})
   s.gameId=Date.now().toString(36)
   active=true;state.map=false;state.zoom=1
   select(s.factions[s.player].capital)
   startPlanning()
   tab='';center=true
   checkpoint('start');chime(true)
 }else if(a==='scenario'||a==='house'||a==='randomSeed'||a==='previousSetup'){
   if(a==='scenario')Object.assign(config,{scenario:b,seed:names[b][4],player:names[b][5]})
   if(a==='house')config.player=b
   if(a==='randomSeed')config.seed=randomSeed(config.seed)
   if(a==='previousSetup'){
     // Only copy start options. The saved timeline is untouched until Begin.
     const saved=await load('current')
     if(!saved)return notify(t('暂无自动进度','No autosave found'),true)
     const {scenario,player,seed,classic,guidance}=saved.s
     Object.assign(config,{scenario,player,seed,classic,guidance})
   }
   notice.hidden=true
   s=newGame({...config,lang:s.lang})
 }else if(a==='tab'){
   if(b!==tab&&!notice.classList.contains('warning'))notice.hidden=true
   if(b==='saves')await readSlots()
   switchTab(b)
 }else if(a==='title'){
   if(!lastSaved&&!confirm(t('尚未保存，仍要退出？','Leave without saving?')))return
   await readSlots()
   active=false;tab='';s=newGame({...config,lang:s.lang});base=null
 }else if(a==='export'){
   await writes
   const url=URL.createObjectURL(new Blob([JSON.stringify({...record(),archive})],{type:'application/json'}))
   const link=document.createElement('a')
   link.href=url;link.download='Jianghan-'+s.player+'-'+s.month+'.json';link.click()
   setTimeout(()=>URL.revokeObjectURL(url),30000)
 }else if(a==='import'){input.value='';input.click();return}
 else if(a==='save'||a==='erase'){
   if(slots.some(v=>v.slot===b)&&!confirm(a==='erase'?t('删除此存档？','Delete this save?'):t('覆盖此存档？','Overwrite this save?')))return
   if(a==='erase')await erase(b)
   else await save(b,{...record(document.getElementById('slot-name').value.trim().replace(/[<>]/g,'')),archive})
   await readSlots()
   notify(a==='erase'?t('已删除','Deleted'):t('已保存','Saved'))
 }else if(a==='rewind'){
   if(!confirm(t('回到该月月初？当前自动进度将被替换，手动存档保留。','Return to that month? This replaces autosave and keeps manual slots.')))return
   await writes
   const data=await recoverStart(archive,Number(b),s)
   restore(data)
   return checkpoint('start')
 }else if(a==='load'){
   if(active&&b!=='current'&&!confirm(t('读取将替换当前进度，继续吗？','Replace the current progress?')))return
   await writes
   const loaded=await load(b)
   if(loaded){
     if(b!=='current')loaded.s.gameId=Date.now().toString(36)
     return restore(loaded)
   }
   notify(t('暂无存档','Empty slot'),true)
 }else if(a==='hints'||a==='manual'||a==='target'){
   if(!active)config.guidance=!config.guidance
   else{
     if(a==='hints')s.guidance=!s.guidance
     if(a==='manual')s.manual=!s.manual
     if(a==='target')s.target=b
     checkpoint()
   }
 }else if(a==='battle'||a==='asylum'||a==='sandbox')return settle(a,a==='battle'?act:b)
 else if(!hasGame())return
 else if(a==='itinerary'&&tab==='itinerary'){
   notice.hidden=true
   if(b==='take'){
     const result=applyProposal(s,state.orders,state.preview)
     if(!result)return notify(t('局势有变，请重新打开本月方略。','The situation has changed. Reopen the plan.'),true)
     s=result.s
     state.orders=result.orders
     resetLocal()
     checkpoint()
   }else if(b==='undo')undo('itinerary')
   dialog.querySelector('.sheet-body').scrollTop=0
 }
 else if(a==='ask')center=consult(b,d,value)
 else if(a==='map'){
   state.map=!state.map
   select(myCity().id);center=true;tab=''
 }else if(a==='cycle'){
   const own=cities(s,s.player)
   select(own[(own.indexOf(myCity())+Number(b)+own.length)%own.length].id)
   center=true
 }else if(a==='zoom'){
   state.zoom=b==='reset'?1:Math.min(2,Math.max(.75,state.zoom+(b==='in'?.25:-.25)))
   center=true
 }else if(a==='review'){
   state.review=b;tab='review'
 }else if(a==='frame'){
   frame(s,state.review,b,dialog)
   return
 }else if(a==='skyline'){
   select(b);state.map=false;switchTab('skyline');center=true
 }else if(a==='structure'){
   local.economy={building:b};switchTab('build')
 }else if(a==='viewcity'){
   state.openingView=b==='old'
 }else if(a==='browse'){
   select(b);state.map=s.cities[b].owner!==s.player;tab='district';center=true
   dialog.querySelector('.sheet-body').scrollTop=0
 }else if(a==='place'){
   select(b);state.map=true;tab='intel'
 }else if(a==='contact'){
   local.politics.target=b;tab='diplomacy'
 }else if(a==='home'||a==='manage'){
   select(b);state.map=false;center=true;tab=a==='manage'?'city':''
 }else if(a==='delegate'){
   send({type:'economy.manage',city:b,field:'all'},t('切换委任','Toggle delegation'))
 }else if(a==='event'){
   if(send({type:'event',yes:b==='yes'},t('奏报 · ','Dispatch · ')+label))tab=''
 }else if(a==='example'){
   const city=myCity().id
   if(send({type:'war.train',kind:'spear',n:40,city},t('编训枪兵 40','Train 40 spears'))){
     send({type:'war.recruit',n:40,city},t('征兵 40','Draft 40'))
     tab='plan'
   }
 }else if(a==='undo')undo(Number(b))
 else if(a==='advance'||a==='run'){
   if(notices(s).length&&!confirm(t('有待留意事项。确认仍然封令？','Proceed despite the warnings?')))return
   for(let i=0;i<(a==='run'?6:1);i++){
     await settle('advance')
     if(s.phase!=='plan'||notices(s).length||s.report.clashes.some(v=>v.loser===s.player||v.winner===s.player)||!lastSaved)break
   }
   return
 }else if(systems[a]&&moduleFor[tab]===a){
   systems[a].action(s,state.cid,tab,local[a],act,o=>send(o,label),value)
 }else return
 render(center)
}
async function dispatch(act,value,label){
 if(busy||!act)return
 busy=true
 try{chime();await handle(act,value,label)}
 catch(err){console.error(err);notify(err.message,true)}
 finally{busy=false}
}
document.addEventListener('submit',ev=>{
 if(ev.target.id!=='adv-query')return
 ev.preventDefault()
 const text=ev.target.querySelector('input').value.trim().slice(0,72)
 if(text)dispatch('ask:query',text)
})
document.addEventListener('click',ev=>{
 const node=ev.target.closest('[data-act]')
 if(ev.detail>1&&(node?.dataset.act?.startsWith('ask:draft:')||node?.dataset.act==='itinerary:take'))return
 if(node&&!node.disabled)dispatch(node.dataset.act,undefined,node.textContent.trim())
 else if(ev.target===dialog){
   const r=dialog.getBoundingClientRect()
   if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dispatch('close')
 }
})
// Preserve the editing control and its keyboard while updating the live price,
// forecast and submit buttons. Replacing a focused input on blur eats the tap.
document.addEventListener('input',ev=>{
 const el=ev.target
 if(el.id==='world-seed'){
   if(el.checkValidity()&&validSeed(el.valueAsNumber)){
     config.seed=el.valueAsNumber
     notice.hidden=true
   }
   return
 }
 if(el.id==='review-month')return frame(s,state.review,0,dialog)
 if(!el.matches('input[type="number"][data-change]')||busy)return
 const key=moduleFor[tab]
 if(!key)return
 systems[key].action(s,state.cid,tab,local[key],el.dataset.change,send,el.value)
 const preview=document.createElement('div')
 preview.innerHTML=content(tab)
 let field=preview.querySelector('[data-change="'+el.dataset.change+'"]')
 let original=el
 while(field&&field!==preview){
   const from=field.parentElement, to=original.parentElement
   const at=Array.prototype.indexOf.call(to.childNodes,original)
   if(from.childNodes[at]!==field)break
   while(original.nextSibling)original.nextSibling.remove()
   while(field.nextSibling)to.append(field.nextSibling)
   for(let i=0;i<at;i++)if(!to.childNodes[i].isEqualNode(from.childNodes[i]))
     to.childNodes[i].replaceWith(from.childNodes[i].cloneNode(true))
   field=from
   original=to
 }
})
document.addEventListener('change',ev=>{
 const el=ev.target
 if(el.tagName==='SELECT'&&el.dataset.change)dispatch(el.dataset.change,el.value,el.textContent.trim())
})
dialog.addEventListener('cancel',event=>{event.preventDefault();dispatch('close')})
document.addEventListener('keydown',event=>{
 if(dialog.open||event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.target.matches('select,input,textarea'))return
 if(active&&event.key==='Escape')dispatch('tab:menu')
 if(hasGame()&&event.key.toLowerCase()==='m')dispatch('map')
 if(hasGame()&&event.key.toLowerCase()==='e')dispatch('tab:plan')
 if(hasGame()&&event.key.toLowerCase()==='a')dispatch('tab:advisor')
})
input.addEventListener('change',async()=>{
 const file=input.files?.[0]
 if(!file)return
 try{
   if(file.size>16*1024*1024)throw Error(t('文件过大','File too large'))
   const result=decode(await file.text())
   if((active||current())&&!confirm(t('从文件恢复并替换自动进度？','Resume this file and replace autosave?')))return
   await writes
   result.s.gameId=Date.now().toString(36)
   restore(result)
 }catch(err){notify(err.message,true)}
})
// Mouse drag for wide maps. Touch browsers use native inertial scrolling.
let drag
app.addEventListener('pointerdown',e=>{
 const el=e.target.closest('.scroll-world')
 if(e.pointerType!=='mouse'||e.button||!el||e.target.closest('button'))return
 el.setPointerCapture(e.pointerId)
 drag={el,left:e.clientX+el.scrollLeft,top:e.clientY+el.scrollTop}
})
app.addEventListener('pointermove',e=>{
 if(drag){drag.el.scrollLeft=drag.left-e.clientX;drag.el.scrollTop=drag.top-e.clientY}
})
for(const name of ['pointerup','pointercancel','lostpointercapture'])app.addEventListener(name,()=>{drag=null})
resetLocal()
render()
readSlots().then(()=>{if(!active&&!tab)render()})
