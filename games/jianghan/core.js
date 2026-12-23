import {validSeed} from './seed.js'
import {D} from './data.js'
export {D}
export const tr=(s,zh,en)=>s.lang==='en'?en:zh
export const clamp=(x,min=0,max=100)=>Math.max(min,Math.min(x,max))
export const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export const civ=c=>c.farm+c.work+c.merchant+c.labor
export const regular=c=>Object.values(c.troops).reduce((a,b)=>a+b,0)
const batch=arr=>arr.reduce((sum,x)=>sum+x.n,0)
export const army=c=>regular(c)+c.reserve+c.recruits+batch(c.training)+batch(c.wounded)
export const pop=c=>civ(c)+army(c)
export const level=(c,id)=>Math.max(0,(c.buildings[id]||0)-(c.damaged.includes(id)?1:0))
export const cities=(s,id)=>Object.values(s.cities).filter(c=>c.owner===id)
export const pair=(a,b)=>a<b?a+'|'+b:b+'|'+a
export const hostile=(s,a,b)=>s.wars.includes(pair(a,b))
const edgeMap = new Map(D.edges.map(e=>[pair(e.a,e.b),e]))
export const edge=(a,b)=>edgeMap.get(pair(a,b))
export const around=(s,id)=>D.edges.filter(e=>e.a===id||e.b===id).map(e=>s.cities[e.a===id?e.b:e.a])
export function takeCiv(c,n) {
  const before=n
  for(const key of ['labor','work','merchant','farm']){
    const m=Math.min(c[key],n)
    c[key]-=m; n-=m
    if(!n)break
  }
  return before-n
}
const names='Linchuan Xinhe Shijin Anling Tongshan Nanqiao Shuoyuan Yuguan Cangmu Jiangling Liuxi Baisha Linhai Zhuwan Dongdi Bashan Songling Chiyan Guangze Hukou Nanpu Longxi Shaquan Zhanting Liaochuan Jintai Yuyang'.split(' ')
export const cityName=(s,id)=>tr(s,s.cities[id]?.name,names[Number(id?.slice(1))-1])||id||'—'
export function factionName(s,id) {
  const f=s.factions[id]
  if(!f)return tr(s,'无主','Unclaimed')
  return id.startsWith('N')?cityName(s,'C'+id.slice(1)):tr(s,f.zh,f.en)
}
export const personName=(s,id)=>tr(s,s.people[id]?.zh,s.people[id]?.en)||tr(s,'空缺','Vacant')
export function log(s,zh,en,owner=s.player,city=''){
  if(owner===s.player||owner==='*')s.logs.push({month:s.month,zh,en:en||zh,city})
}
export function createWorld({player='F1',scenario='standard',seed,lang='zh'}={}){
  const defaultSeed={standard:2,frontier:5,delta:1}
  const s={version:1,player,month:1,lang,seed:seed??defaultSeed[scenario],scenario,manual:true,auto:false,testing:false,
    cities:{},factions:{},people:{},logs:[],wars:[],blocked:[],weather:{},phase:'plan',history:[],events:[],claims:[]}
  if(!/^F[1-6]$/.test(player)||!Object.hasOwn(defaultSeed,scenario)||!validSeed(s.seed))throw Error('Invalid campaign')
  for(const base of D.cities){
    const id=base.city, owner=base.owner
    const tpl=D.factions.find(f=>f.id===(owner.startsWith('F')?owner:'N'))
    const f=s.factions[owner]??={...tpl,id:owner,name:base.name,capital:id,cash:0,rep:50,tech:[],science:0,alive:true}
    f.cash+=6000
    const buildings=Object.fromEntries(D.buildings.filter(b=>b.extra==='start').map(b=>[b.id,1]))
    if(scenario==='delta'&&D.edges.some(e=>e.mode==='water'&&(e.a===id||e.b===id)))buildings.dock=1
    const c=s.cities[id]={...base,id,buildings,port:'',damaged:[],project:null,ledger:{},changed:false,auto:false,
      farm:560,work:100,merchant:80,labor:110,grain:10500,wood:300,stone:200,iron:100,horse:30,goods:100,
      wall:60,approval:65,order:65,health:75,crop:0,tax:'standard',ration:'full',craft:'mixed',
      troops:{spear:60,bow:40,shield:0,horse:0,crossbow:0,engine:0,navy:0},reserve:50,recruits:0,training:[],wounded:[]}
    for(const p of D.officers.filter(p=>p.home===id)){
      const role=p.initialRole
      s.people[p.id]={...p,city:id,owner:role==='free'?'':owner,role,loyalty:role==='free'?0:75}
      if(role!=='free') c[role]=p.id
    }
  }
  if(scenario==='frontier'){
    s.wars.push(pair('F2','F3'))
    for(const fid of ['F2','F3']){
      const f=s.factions[fid],c=s.cities[f.capital]
      f.cash-=600;c.iron+=30;c.horse+=30;c.labor-=20;c.reserve+=20
    }
  }
  return s
}
