// Offline search prioritization only. Neither the outcome nor the map's
// provenance is made available to a deployed policy.
import assert from 'node:assert/strict'

// The original Grid menu groups actions by game rule. The tactical streams
// use some of the same labels, so their source must be considered first.
const grid={
  economy:['caravan','foundry'],enlist:['guild','line'],raid:['raid','needle','late','relief'],
  burst:['rapid','rider','band','short'],guard:['covered','shelter','detour','surprise'],
  followup:['wheel','chase','rampart','cache'],prepare:['stores','early','reserve']
}
const gridArm=Object.fromEntries(Object.entries(grid).flatMap(([k,v])=>v.map(a=>[a,k])))
export function family({stream:s,label:a}){
  if(a==='base'||a==='long'||a==='prior')return null
  if(['grid','variety','gap-retry','pivot-pairs'].includes(s)){
    if(/^(caravan|foundry)-(guild|line)$/.test(a))return 'pivot'
    return gridArm[a]??null
  }
  if(s==='pivot-forks')return 'pivot'
  if(s==='contact-series'||s==='team-flow'||s==='uncovered-team')return 'formation'
  if(s.startsWith('supply-'))return 'supply'
  if(['rally','rally-series','margin'].includes(s))return 'rally'
  if(['closure','revisit','uncovered'].includes(s))return 'local'
  if(['salvo','breach'].includes(s))return 'focus'
  if(s==='burst-matches'||s==='incense-matches')return 'items'
  if(['gap','mix','prospect-gap','prospect-replica','prospect-cases','unwon'].includes(s)){
    if(['relay','screen','redirect','commit'].includes(a))return 'volley'
    if(['focus','paired','early'].includes(a))return 'formation'
    if(['finish','cover','rotate','advance'].includes(a))return 'contact'
  }
  return null
}

// A counted pair needs two implementation labels and two different traces.
// The strongest claim also requires disjoint traces ACROSS both pairs.
export function evidence(row){
  const base=row.attempts.find(a=>a.label==='base')
  assert.ok(base)
  const grouped=new Map()
  for(const a of row.attempts){
    const k=family(a)
    if(!k||a.hash===base.hash)continue
    if(!grouped.has(k))grouped.set(k,[])
    grouped.get(k).push({stream:a.stream,page:a.page,label:a.label,hash:a.hash})
  }
  const pairs=[]
  for(const [family,list] of grouped)for(let i=0;i<list.length;i++)for(const b of list.slice(i+1)){
    const a=list[i]
    if(a.hash!==b.hash&&a.label!==b.label)pairs.push({family,paths:[a,b]})
  }
  for(const a of pairs)for(const b of pairs){
    if(a.family===b.family)continue
    if(new Set([...a.paths,...b.paths].map(t=>t.hash)).size===4)return {level:'two-families',proof:[a,b]}
  }
  if(pairs.length)return {level:'one-family',proof:[pairs[0]]}
  return {level:row.traces.length===1?'unchanged':'thin',proof:[]}
}

export function problem(traces,rule){
  assert.ok(traces.length&&traces.every(y=>!y.win))
  if(traces.filter(y=>y.timeout).length*2>=traces.length)return 'timeout'
  if(rule==='leaders'&&traces.filter(y=>!y.timeout&&y.rounds<=15).length*2>=traces.length)return 'early'
  return 'loss'
}
export function propose(row,limited,reason){
  const labels=new Set(row.attempts.map(t=>t.label))
  const possible=[]
  if(limited){
    if(reason==='early')possible.push(['line-cover','line-reserve'])
    possible.push(['screen','relay'],['focus','early'],['guild-cover','guild-reserve'],
      ['line-cover','line-reserve'],['caravan-advance','caravan-rotate'],['foundry-advance','foundry-rotate'])
  }
  if(reason==='timeout')possible.push(['rush','volley'],['advance','rotate'])
  if(reason==='early')possible.push(['retreat','wall'])
  possible.push(['finish','cover'],['advance','rotate'],['rush','volley'],['retreat','wall'])
  return possible.find(pair=>pair.every(a=>!labels.has(a)))??[]
}
const rankLevel={'two-families':0,unchanged:1,'one-family':2,thin:3}
const rankProblem={timeout:0,early:1,loss:2}
const priority=(a,b)=>rankLevel[a.evidence.level]-rankLevel[b.evidence.level]||
  rankProblem[a.problem]-rankProblem[b.problem]||b.unique-a.unique||a.i-b.i||a.seat-b.seat

// Round-robin across rule, player count and town limits. Prefer different
// maps even when a map has multiple unresolved seats. Never expand the
// budget by re-introducing a reserved map.
export function choose(rows,limit=36,{allowSharedMap=false,reserved=[]}={}){
  assert.ok(Number.isSafeInteger(limit)&&limit>=0)
  const used=new Set(reserved.map(t=>t.i)),terrains=new Set(reserved.map(t=>t.map?.terrain??t.terrain))
  const bins=new Map()
  for(const r of [...rows].sort(priority)){
    if(r.blocked.length||!r.arms.length||r.sharedMap&&!allowSharedMap)continue
    if(!bins.has(r.group))bins.set(r.group,[])
    bins.get(r.group).push(r)
  }
  const out=[]
  while(out.length<limit&&bins.size){
    for(const [group,q] of bins){
      while(q.length&&(used.has(q[0].i)||terrains.has(q[0].map.terrain)))q.shift()
      if(!q.length){bins.delete(group);continue}
      const r=q.shift()
      out.push({...r,rank:out.length+1})
      used.add(r.i)
      terrains.add(r.map.terrain)
      if(out.length>=limit)break
    }
  }
  return out
}
