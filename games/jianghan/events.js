import {weatherCounty} from './seed.js'
import {D, civ, pop, level, cities, around, clamp, hostile, log, tr, cityName} from './core.js'
import {payroll, importLoss} from './politics-shared.js'

export function climate(s, month=s.month) {
  const m=(month-1)%12+1, year=Math.floor((month-1)/12)
  const result={weather:{},blocked:[],news:[]}
  for(const w of D.calendar){
    if(m!==w.forecast_month && (m<w.start_month||m>=w.start_month+w.duration))continue
    let j=weatherCounty(s.seed,year,w.region_offset)
    const preview=m===w.forecast_month
    let road
    if(w.id==='W3'){
      for(let i=0;i<9;i++){
        road=D.edges.find(e=>e.mode==='water' && [e.a,e.b].some(id=>s.cities[id].county==='J'+j))
        if(road)break
        j=j%9+1
      }
      if(!preview)result.blocked.push(road.edge)
    }
    const targets=D.cities.filter(c=>c.county==='J'+j)
    result.news.push({id:w.id,zh:w.zh,en:w.en,region:targets[0].region,county:'J'+j,preview,road:road?.edge})
    if(preview)continue
    for(const c of targets)Object.assign(result.weather[c.city]??={},{
      W1:{drought:35},W2:{flood:60},W4:{locust:25},W5:{winter:true},W6:{fair:true}
    }[w.id])
  }
  return result
}
const house=c=>[900,1200,1600,2000][level(c,'housing')]
export const stories=[
 ['赈粥','Food relief','米铺已见底。付 300 文，从邻郡调 180 粮，民心 +2。','Spend 300 for 180 grain from outside. Approval +2.'],
 ['营中请饷','Unpaid troops','典卖 60 石补入 180 文，民心 −2。','Sell 60 stone for 180 coins. Approval −2.'],
 ['医棚','Field clinic','付 140 文和 8 商品，健康 +8。若无医馆又不处理，健康 −2。','Pay 140 and 8 goods for +8 health. Without a clinic, declining costs 2 health.'],
 ['巡夜','Night watch','付 160 文和 20 木，治安 +8。否则下月首笔外贸加收 30 文。','Spend 160 and 20 timber for +8 order or pay 30 on the next month’s first foreign shipment.'],
 ['故乡来书','A letter from home','花 120 文接济失城的家眷，当事人忠诚 +8。','Support a displaced family for 120 coins. Loyalty +8.'],
 ['江畔流民','Families at the quay','40 户携老扶幼来投。付 160 粮和 20 木，月末按空房安置，民心 +1。','Give 160 grain and 20 timber to house up to 40 families. Approval +1.'],
 ['堤岸抢修','Repair the levee','付 45 木、20 石，山洪的减产幅度从 60 降到 35 个百分点。','Pay 45 timber and 20 stone to cut crop loss from 60 to 35 percentage points.'],
 ['战马散失','Scattered mounts','从商旅处用 150 文补购 4 匹马。','Restock four mounts for 150 coins.'],
 ['作坊订单','A workshop order','交 25 商品换 230 文。若保留至少 80 商品，拒绝时民心 +1。','Sell 25 goods for 230 coins. Decline and retain 80 goods for +1 approval.'],
 ['乡校','Local school','付 200 文资助学子，本月额外获得 4 点研究。','Spend 200 on students for 4 extra research points.'],
 ['退伍归田','Return to the fields','复员 20 名预备兵，补作役户，民心 +2。','Return 20 reserves to civic work. Approval +2.'],
 ['义仓借粮','Granary loan','借出 500 粮，三个月后收回 550，随城交接。','Lend 500 grain to receive 550 in three months. The current city keeps repayment.']
]
const cooldown=[3,4,6,4,12,4,12,8,6,12,12,9]
export function chooseEvents(s){
  s.events=[]
  const next=climate(s,s.month+1)
  for(const f of Object.values(s.factions)){
    const homes=cities(s,f.id)
    if(!homes.length)continue
    const eligible=homes.filter(c=>!c.changed)
    const best=(fn,list=eligible)=>list.map(c=>[c,fn(c)]).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1])[0]?.[0]
    const displaced=Object.values(s.people).filter(p=>p.owner===f.id && ['general','governor'].includes(p.role)&&s.cities[p.home].changed&&s.cities[p.home].owner!==p.owner).sort((a,b)=>a.loyalty-b.loyalty)[0]
    const failed=s.failedTrades?.find(a=>a.buyer===f.id)
    const options=[
      ()=>best(c=>c.ledger.shortage),()=>best(c=>c.ledger.salaryGap),()=>best(c=>50-c.health),()=>best(c=>45-c.order),
      ()=>displaced&&s.cities[displaced.city],
      ()=>s.month>=3&&best(c=>c.welcome!==false&&c.grain>=4*pop(c)&&house(c)-pop(c)>=40?house(c)-pop(c):0),
      ()=>best(c=>next.weather[c.id]?.flood?c.farm:0),()=>failed&&s.cities[failed.to],
      ()=>best(c=>c.goods>=100?c.goods:0),()=>f.tech.length<D.tech.length&&best(c=>level(c,'academy')?(s.people[c.governor]?.politics||40):0),
      ()=>best(c=>c.reserve>=30?700-civ(c):0),
      ()=>best(c=>level(c,'granary')>=2&&c.grain>10*pop(c)?c.grain/Math.max(pop(c),1):0)
    ]
    f.cool??={}
    for(const [id,find] of options.entries()){
      if(f.cool[id]>s.month+1)continue
      const c=find()
      if(!c||c.owner!==f.id)continue
      s.events.push({id,city:c.id,owner:f.id,person:id===4?displaced.id:''})
      f.cool[id]=s.month+1+cooldown[id]
      break
    }
  }
}
const costs=[{cash:300},{stone:60},{cash:140,goods:8},{cash:160,wood:20},{cash:120},{grain:160,wood:20},{wood:45,stone:20},{cash:150},{goods:25},{cash:200},{reserve:20},{grain:500}]
export function resolveEvent(s,e,yes){
  const f=s.factions[e.owner], c=s.cities[e.city], p=s.people[e.person]
  if(!c||c.owner!==e.owner||!f||e.choice!==undefined)return tr(s,'该事件已结束','Event closed')
  if(yes){
    const cost=costs[e.id]
    if(!cost||Object.entries(cost).some(([k,n])=>(k==='cash'?f:c)[k]<n) || (e.id===4&&p?.owner!==e.owner))return tr(s,'条件不足，请调整计划或暂缓','Requirements not met. Adjust orders or decline.')
    for(const [key,n] of Object.entries(cost)){
      const store=key==='cash'?f:c
      store[key]-=n
      if(c.imported&&key in c.imported)importLoss(c,key,n)
    }
    switch(e.id){
      case 0:c.grain+=180;break
      case 1:f.cash+=180;break
      case 4:p.loyalty=clamp(p.loyalty+8);break
      case 6:(s.weather[c.id]??={}).flood=35;break
      case 7:c.horse+=4;break
      case 8:f.cash+=230;break
      case 10:c.labor+=20;c.ledger.demobilized=(c.ledger.demobilized||0)+20;break
      case 11:s.claims.push({month:s.month+3,city:c.id});break
    }
  }else if(e.id===3)c.escortMonth=s.month+1
  e.choice=!!yes
  log(s,c.name+' · '+stories[e.id][0]+(yes?'已办':'暂缓'),cityName({...s,lang:'en'},c.id)+' · '+stories[e.id][1]+(yes?' accepted':' declined'),e.owner,c.id)
}
export function eventAI(s,e){
  const c=s.cities[e.city],f=s.factions[e.owner]
  const safe=f.cash-(costs[e.id].cash||0)>=2*payroll(s,e.owner)
  const prefer=[true,true,true,safe,safe,c.grain-160>=4*pop(c)&&house(c)-pop(c)>=40,safe,c.horse<30,c.goods>120,safe,!around(s,c.id).some(n=>hostile(s,n.owner,e.owner)),c.grain-500>=10*pop(c)]
  if(resolveEvent(s,e,prefer[e.id]))resolveEvent(s,e,false)
}
export function eventIncome(s){
  for(const e of D.edges){
    if(s.blocked.includes(e.edge))continue
    const c=s.cities[e.claim],node=D.nodes.find(r=>r.node===e.node)
    if(c.changed||!node.amount)continue
    c[node.output]+=node.amount
    const grants=c.ledger.nodes??={}
    grants[node.output]=(grants[node.output]||0)+node.amount
  }
  for(const e of s.events)if(e.choice&&e.id===9&&!s.cities[e.city].changed){
    const f=s.factions[e.owner]; f.science=Math.min(999,f.science+4)
  }
}
export function eventEnd(s){
  for(const c of Object.values(s.cities)){
    if(s.weather[c.id]?.winter){
      if(c.wood<15)c.health=clamp(c.health-3)
      importLoss(c,'wood',Math.min(c.wood,15));c.wood=Math.max(0,c.wood-15)
    }
  }
  for(const e of s.events){
    const c=s.cities[e.city]
    if(c.changed||c.owner!==e.owner)continue
    if(!e.choice){
      if(e.id===2&&!level(c,'clinic'))c.health=clamp(c.health-2)
      if(e.id===8&&c.goods>=80)c.approval=clamp(c.approval+1)
      continue
    }
    if(e.id===5){
      const n=clamp(house(c)-pop(c),0,40)
      c.labor+=n;c.registered=(c.registered||0)+n;c.ledger.immigrants=(c.ledger.immigrants||0)+n
    }
    if(e.id===3)c.order=clamp(c.order+8)
    if(e.id===2)c.health=clamp(c.health+8)
    c.approval=clamp(c.approval+([2,-2,0,0,0,1,0,0,0,0,2,0][e.id]||0))
  }
}
