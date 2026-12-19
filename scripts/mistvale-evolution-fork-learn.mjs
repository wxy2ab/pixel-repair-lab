// This is a model for *offline* search after a known terminal outcome.
// Each example compares alternatives at one verified fork. Keep paired
// contrasts separate, e.g. the caster's marginal effect vs. a two-unit push.
import {better} from './mistvale-evolution-relay-learn.mjs'

export function attributes(point,arm){
  const c=point.context,f=point.features
  const keys=['players/'+c.sides,c.mode,c.fog?'fog':'clearMap','front/'+c.contact,
    c.heroes?'withHero':'noHero',c.troops<10?'smallForce':'largeForce']
  if(arm==='hero'){
    keys.push(f.hero.guard?'guard':'specialist',f.hero.reserve<f.hero.originalCost.gold?'tight':'reserve',
      f.hero.screens*3<c.troops?'thinScreen':'screened')
  }else if(arm==='formation'){
    const t=f.formation
    keys.push('add/'+t.to,'from/'+t.from,'why/'+t.reason,t.triosAfter>t.triosBefore?'extraTrio':'sameTrios')
  }else{
    keys.push(f.orders[0].screen?'shield':'mobile',f.orders[2].healer?'healer':'caster',
      f.features.visible?'seen':'scout',f.features.near<=10?'close':'far')
  }
  return keys
}

export function examples(id,point,results){
  const rows=[]
  for(const arm of Object.keys(point.options)){
    const t=results[arm]
    if(!t)continue
    const base=results.original
    const value=t.win!==base.win?+t.win-+base.win:t.win?
      (better(t,base)?.18:better(base,t)?-.18:0):.06*(base.timeout-t.timeout)
    rows.push({id,arm,prior:base.win,features:attributes(point,arm),value,
      changed:base.hash!==t.hash,win:t.win,timeout:t.timeout})
  }
  return rows
}

// First pool within a map so long, difficult games do not dominate.
// The caller may withhold an entire map, including every seat and retry.
export function fit(examples,exclude){
  const table={}
  const usable=examples.filter(t=>t.id!==exclude)
  for(const map of Map.groupBy(usable,t=>t.id).values()){
    const entries=new Map()
    for(const t of map){
      const key=t.arm+'/'+Number(t.prior)
      for(const name of [key,...t.features.map(v=>key+'/'+v)]){
        if(!entries.has(name))entries.set(name,[])
        entries.get(name).push(t)
      }
    }
    for(const [name,rows] of entries){
      const t=table[name]??={maps:0,value:0,wins:0,changed:0,timeouts:0}
      t.maps++
      for(const k of ['value','win','changed','timeout'])
        t[k==='win'?'wins':k==='timeout'?'timeouts':k]+=rows.reduce((n,r)=>n+Number(r[k]),0)/rows.length
    }
  }
  return table
}
export function predict(table,prior,point,arm){
  const key=arm+'/'+Number(prior),all=table[key]
  const count=all?.maps??0,mean=(all?.value??0)/(count+5)
  let weighted=0,weight=0
  const features=attributes(point,arm)
  for(const field of features){
    const stats=table[key+'/'+field]
    if(!stats)continue
    const reliability=stats.maps/(stats.maps+6)
    weighted+=reliability*(stats.value+6*mean)/(stats.maps+6)
    weight+=reliability
  }
  const expected=(mean+weighted)/(1+weight)
  return {count,expected,priority:expected+.055/Math.sqrt(1+count)}
}

export function branches(point,results){
  const pairs=[]
  for(const arm of Object.keys(point.options))if(results[arm])
    pairs.push([arm,'original'])
  if(results.duo&&results.trio)pairs.push(['trio','duo'])
  if(results.formation&&results.hero)pairs.push(['hero','formation'])
  return pairs
}
export function distribution(rows){
  const groups={}
  for(const {point,results} of rows){
    const {sides,mode,contact}=point.context
    for(const [arm,ref] of branches(point,results)){
      const a=results[arm],b=results[ref]
      const bins=groups[arm+'-'+ref]??={}
      for(const k of ['all','players/'+sides,mode,contact]){
        const t=bins[k]??={n:0,original:0,wins:0,gained:0,lost:0,net:0,originalTimeouts:0,timeouts:0,
          changed:0,incomplete:0}
        t.n++
        t.original+=b.win
        t.wins+=a.win
        t.gained+=a.win&&!b.win
        t.lost+=b.win&&!a.win
        t.net=t.gained-t.lost
        t.originalTimeouts+=b.timeout
        t.timeouts+=a.timeout
        t.changed+=a.hash!==b.hash
        t.incomplete+=a.complete===false||b.complete===false
      }
    }
  }
  return groups
}
