import {D,cityName,esc,level,tr} from './core.js'
import {btn} from './ui.js'
import {icon} from './icons.js'

export function cityArt(c){
 const i=Number(c.id.slice(1))
 return i===1?'original':'atlas-'+String(Math.floor(i/2)).padStart(2,'0')+(i%2?' lower':' upper')
}

// Hall, academy, inn, barracks, market, embassy, works and gate.
export const positions=[
 [55,21,18,31,35,44,15,63,48,53,72,46,63,68,45,75],
 [70,25,47,32,58,52,76,65,40,65,28,40,17,59,54,76],
 [27,24,74,35,45,38,17,57,50,58,68,49,34,72,73,74],
 [50,21,26,34,69,33,78,58,32,53,57,48,20,72,50,74],
 [29,28,49,37,22,47,16,66,42,62,78,60,72,39,56,76],
 [71,26,30,25,51,36,19,55,33,67,64,54,48,57,76,74],
 [31,26,57,26,44,42,73,44,31,62,60,54,48,74,17,49],
 [59,24,33,27,18,44,31,61,50,53,75,34,54,74,71,57],
 [47,24,71,29,33,42,19,62,54,52,72,61,34,71,57,77],
 [26,26,49,27,39,42,16,53,34,64,61,44,77,55,54,75],
 [66,24,27,25,49,41,19,47,67,51,29,66,48,71,77,73],
 [63,26,43,29,76,45,28,42,56,51,40,64,21,71,68,74],
 [72,28,47,26,59,44,74,64,44,60,28,42,18,64,54,77],
 [32,27,53,27,25,47,72,38,36,63,70,61,51,48,57,76],
 [64,24,40,30,23,43,75,47,54,49,36,62,17,67,65,74],
 [67,22,24,25,46,36,33,52,76,60,61,43,76,35,55,63],
 [52,25,29,32,71,34,18,55,42,54,78,59,58,70,30,76],
 [22,33,43,25,35,46,18,64,54,54,71,39,73,66,40,74],
 [62,23,28,30,41,45,19,47,35,65,78,42,67,69,50,56],
 [58,25,38,29,26,48,76,55,56,53,70,35,18,65,45,73],
 [44,23,69,28,32,39,17,58,49,54,66,62,36,69,53,77],
 [30,23,68,28,45,38,24,51,58,56,75,51,36,72,64,76],
 [59,24,33,29,73,42,24,49,44,53,30,68,73,68,52,76],
 [50,24,29,28,67,36,20,53,44,54,61,62,34,74,77,73],
 [29,26,50,24,42,42,19,51,60,53,72,34,69,74,37,70],
 [67,26,42,25,28,40,72,50,36,61,53,46,18,69,59,75],
 [45,23,63,31,39,43,21,29,53,54,76,55,35,68,19,57]
]

// Reserve a waterfront, a field, a granary, and a residential site in
// each painting. The remaining lots fill the gaps between those anchors.
const sites=[
 [80,65,17,20,30,62,63,43], [16,47,48,24,34,50,75,43], [73,67,15,22,60,47,24,55],
 [88,42,76,24,32,46,63,40], [71,63,28,24,33,55,52,48], [57,58,16,37,74,36,32,51],
 [26,57,69,28,44,31,21,60], [65,59,18,30,42,46,26,51], [77,52,22,23,58,42,32,47],
 [57,42,71,25,79,48,38,32], [34,57,17,33,62,58,43,44], [26,58,24,43,77,50,58,39],
 [20,56,31,25,69,45,49,39], [77,56,38,23,28,56,50,36], [43,59,23,34,74,41,54,37],
 [38,66,79,70,44,51,37,36], [22,67,38,27,58,55,39,49], [71,57,36,26,51,55,28,57],
 [61,60,35,30,62,36,28,48], [81,55,37,23,25,48,62,50], [29,68,74,46,53,40,33,49],
 [20,69,70,28,54,57,39,46], [52,55,32,53,64,34,23,64], [63,62,22,49,48,39,34,53],
 [16,61,74,32,42,57,58,49], [17,58,38,32,49,52,26,45], [74,61,62,24,46,58,35,39]
]
const sheets=[
 ['hall','housing','granary','farm'],
 ['market','works','barracks','wall'],
 ['canal','clinic','academy','tavern'],
 ['recruit','drill','stable','armory']
]
const port=['commercial','transport','fish','navy']
export function spriteCell(id,tier,branch='-'){
 if(id==='site')return [3,3,2]
 if(id==='watch')return [5,tier-1,0]
 if(id==='dock')return tier===1?[5,3,0]:[5,Math.max(0,port.indexOf(branch)),tier-1]
 for(const [i,sheet] of sheets.entries())if(sheet.includes(id))return [i+1,sheet.indexOf(id),tier-1]
}
export function miniature(id,tier,branch,style=''){
 const cell=spriteCell(id,tier,branch)
 if(!cell)return ''
 const [sheet,x,y]=cell
 return '<i aria-hidden="true" class="structure block-'+sheet+' '+style+'" style="background-position:'+(x*100/3)+'% '+(y*50)+'%"></i>'
}
const fixed=new Set(D.buildings.filter(b=>b.extra==='start').map(b=>b.id))
const weight={hall:1.14,market:1.08,granary:.9,farm:1.13,housing:.99,barracks:1.04,wall:1.2,dock:1.12,academy:1,works:1}
// Terrain boundaries in percent of each painted panorama. Keep rooftops
// away from open water and cliff faces, even in a densely built city.
function offLand(city,key,x,y){
 const port=key==='dock'
 switch(city){
   case 1:return !port&&key!=='canal'&&x>67&&x<82&&y>44
   case 3:return x>46&&x<66&&y<40
   case 5:return y<26
   case 6:return x>73&&y>58||x>34&&x<64&&y<30
   case 8:return x>79&&y<41
   case 10:return !port&&x<26&&y>39&&y<56
   case 12:return !port&&x<38&&y<29
   case 13:return !port&&x<39-.24*y
   case 14:return x>66&&y<35
   case 15:return !port&&x<58&&x>29&&y>45&&y<63
   case 16:return x<20+.19*y||y<25&&(x<39||x>73)||x>45&&x<62&&y>66
   case 17:return x<17&&y<48
   case 18:return x>45&&y<32
   case 19:return port?false:y<30||x>52&&y>46||x>70&&y>36
   case 20:return !port&&x>83
   case 24:return x>79||x>44&&y>71
   case 26:return y<28&&x>35&&x<76
   case 27:return !port&&x>94-.46*y
   default:return false
 }
}
const layouts=new Map()
const plate={hall:0,academy:1,tavern:2,barracks:3,market:4,works:6,wall:7}
function layout(c){
 if(layouts.has(c.id))return layouts.get(c.id)
 const city=Number(c.id.slice(1))-1
 const marks=positions[city],pins=sites[city],places={}
 // These painted entrances are particularly prominent. Place the upgraded
 // gate on the masonry and the waterwheel beside the cliffside stream.
 if(c.id==='C01')places.wall=[46,82]
 if(c.id==='C16')Object.assign(places,{
   hall:[68,24],wall:[54,62],canal:[24,47],granary:[42,39],housing:[36,24],
   barracks:[36,71],works:[82,46],market:[68,68],farm:[85,67],
   academy:[26,31],tavern:[78,29],lot1:[42,19],lot2:[90,30],lot3:[65,43]
 })
 function reserve(key,wantedX,wantedY,flex=1){
   if(places[key])return
   // Fixed slots must not jump when another building is added or removed.
   let best=Infinity,selected
   const occupied=Object.values(places)
   for(let y=19;y<=80;y+=2)for(let x=9;x<=90;x+=2){
     if(offLand(city+1,key,x,y))continue
     let score=(((x-wantedX)*1.5)**2+(y-wantedY)**2)/flex
     if(score>=best)continue
     for(const [a,b] of occupied){
       const dist=Math.hypot((a-x)*1.62,b-y)
       score+=Math.max(0,22-dist)**2*6
     }
     // Avoid having the navigation plaques cover a new roof.
     for(let i=0;i<marks.length;i+=2)
       score+=Math.max(0,12-Math.hypot((marks[i]-x)*1.65,marks[i+1]-y))**2*2
     if(score<best){best=score;selected=[x,y]}
   }
   places[key]=selected
 }
 for(const id of ['hall','wall','dock','market','barracks','works','academy']){
   const n=plate[id]*2
   if(id==='dock')reserve(id,pins[0],pins[1],.38)
   else reserve(id,marks[n],marks[n+1]+(marks[n+1]>64?-9:9))
 }
 for(const [i,id] of ['farm','granary','housing'].entries())reserve(id,pins[2+i*2],pins[3+i*2])
 reserve('canal',pins[0]+(pins[0]>50?-13:13),pins[1]-9,2)
 reserve('tavern',marks[4],marks[5]+9,2)
 for(let n=1;n<=7;n++)reserve('lot'+n,13+((city*13+n*29)%75),31+((city*7+n*19)%46),8)
 layouts.set(c.id,places)
 return places
}
export function siteOf(c,id){
 const sites=layout(c)
 return sites[id]||sites['lot'+(c.lots?.[id]||c.project?.slot)]||sites.lot1
}
export function architecture(c){
 const ids=new Set(Object.keys(c.buildings))
 if(c.project)ids.add(c.project.id)
 return [...ids].filter(id=>!fixed.has(id)||c.buildings[id]>1||c.damaged.includes(id)||c.project?.id===id||id==='wall'&&c.wall>=80)
   .map(id=>{
     const [x,y]=siteOf(c,id),tier=c.buildings[id]||0
     const p=c.project?.id===id?c.project:null
     const damaged=c.damaged.includes(id)
     const facingGate=id==='wall'&&(c.id==='C01'||c.id==='C16')
     const width=(facingGate?1.45:weight[id]||.93)*(tier===3?18:tier===2?15.5:13.5)*(.66+y*.0044)
     const cls=['sky-building',damaged?'ruin':'',p?'underway':'',p?.paused?'paused':''].join(' ')
     return {y,html:'<span class="'+cls+'" data-structure="'+esc(id)+'" data-tier="'+tier+'" style="left:'+x+'%;top:'+y+'%;width:'+width+'%;height:'+width*1.62+'%">'+
       (tier?miniature(id,tier,c.port,'finished'):'')+
       (damaged?'<i class="scorch"></i>':'')+
       (p?miniature('site',1,'-',tier?'scaffold':'scaffold vacant'):'')+'</span>'}
   }).sort((a,b)=>a.y-b.y).map(v=>v.html).join('')
}
function projectName(s,id,n,branch){
 const row=D.buildings.find(b=>b.id===id&&b.level===n&&(b.branch==='-'||b.branch===branch))
 return row?tr(s,row.zh,row.en):''
}
export function skyline(s,c,opening=false){
 const t=(...a)=>tr(s,...a),p=c.project
 const base={...c,buildings:Object.fromEntries([...fixed].map(k=>[k,1])),damaged:[],project:null,wall:60,port:'',lots:{}}
 if(s.scenario==='delta'&&D.edges.some(e=>e.mode==='water'&&[e.a,e.b].includes(c.id)))base.buildings.dock=1
 const view=opening?base:c
 const changes=Object.keys(view.buildings).filter(id=>!fixed.has(id)||view.buildings[id]>1||view.damaged.includes(id)||id==='wall'&&view.wall>=80)
 const pending=p&&!opening
 const progress=p&&projectName(s,p.id,p.level||c.buildings[p.id],p.branch||c.port)
 return '<div class="stack"><div class="row"><h3 class="gold">'+cityName(s,c.id)+'</h3>'+
 btn(t('开局原貌','At start'),'viewcity:old',opening?'active':'')+btn(t('今日城貌','Today'),'viewcity:now',opening?'':'active')+
 btn(icon('build',15)+t('营造','Build'),'tab:build','push')+'</div>'+
 '<div class="sky-view '+cityArt(c)+'">'+architecture(view)+'</div>'+
 (pending?'<div class="row gold">'+miniature('site',1)+' '+progress+' · '+(p.paused?t('暂停','Paused'):t('还需 ','Remaining ')+p.left+t(' 月',' mo.'))+'</div>':'')+
 (changes.length?'<div class="sky-list">'+changes.map(id=>btn(miniature(id,view.buildings[id],view.port)+'<span>'+projectName(s,id,view.buildings[id],view.port)+'<small>'+
 (view.damaged.includes(id)?t('受损 · ','Damaged · '):'')+t('有效等级 ','Effective level ')+level(view,id)+'</small></span>','structure:'+id)).join('')+'</div>':
 '<small>'+t('城中仍是初建时的八处基础设施。完工次月，城内将出现新建筑。','The eight original facilities are in place. New structures appear the month after completion.')+'</small>')+'</div>'
}
export function completedProjects(s){
 if(s.phase!=='plan')return ''
 return s.report.cities.map(v=>{
   const c=s.cities[v.id],id=v.ledger.completed
   if(!id||c.owner!==s.player||!c.buildings[id])return ''
   return '<div class="sky-done row">'+miniature(id,c.buildings[id],c.port)+'<b>'+cityName(s,c.id)+' · '+projectName(s,id,c.buildings[id],c.port)+'</b>'+
     tr(s,'已启用','Now open')+btn(tr(s,'查看城貌','See city'),'skyline:'+c.id,'push active')+'</div>'
 }).join('')
}
