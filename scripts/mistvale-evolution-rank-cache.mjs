// Optional Node training optimization. Install on the initialized runtime
// after its FFA adapters. The game treats rank objects as read-only.
import assert from 'node:assert/strict'

const active=new WeakSet()

// Views and counterfactual branches clone units. Compare values, never just
// unit IDs, hero identities or a reference to a mutable talent dictionary.
function sameTalents(entry,talents){
  let n=0
  for(const k in talents){
    if(entry.talents[k]!==talents[k])return false
    n++
  }
  return n===entry.count
}

export function installRankCache(M,{capacity=4096}={}){
  assert.ok(Number.isSafeInteger(capacity)&&capacity>=1&&capacity<=65536,'Invalid rank cache capacity')
  assert.ok(!active.has(M),'Rank cache already installed')
  const {stats,heroStats,baseRank,gearStats,gearCombat,ecoStats}=M
  for(const fn of [stats,heroStats,baseRank])assert.equal(typeof fn,'function')
  let slots,size,hits,misses,heroHits,heroMisses,enabled=true
  function clear(){
    slots=new Array(capacity)
    size=hits=misses=heroHits=heroMisses=0
  }
  function entry(u,raw){
    const h=u.hero,t=u.training,b=h.bond
    // Unsupported story perks and nonstandard donor records bypass both
    // layers. FFA relabels opponents before heroStats, but not before stats.
    if(u.perks||u.bookLord||u.tideLord||!h.talents||typeof h.id!=='string'||
      b&&(typeof b.type!=='string'||b.bookLord||b.tideLord)||
      M.heroStats!==cachedHero||M.baseRank!==baseRank||M.gearStats!==gearStats||
      M.gearCombat!==gearCombat||M.ecoStats!==ecoStats)return
    // Direct-mapped and bounded. Hash collisions only evict an entry.
    const id=u.id??(h.id.charCodeAt(0)*31+h.id.charCodeAt(1))
    const index=((id*97+(b?b.type.charCodeAt(0)*3+b.branch:0))>>>0)%capacity
    const old=slots[index]
    if(old&&old.raw===raw&&old.side===u.side&&old.ffa===u.ffa&&old.gear===u.gear&&
      old.xp===u.xp&&old.hero===h.id&&old.level===h.level&&old.heroXP===h.xp&&old.origin===h.origin&&
      old.style===b?.type&&old.branch===b?.branch&&old.twilight===b?.twilight&&
      old.trained===!!t&&old.attribute===t?.attribute&&old.skill===t?.skill&&old.mastery===t?.mastery&&
      old.temper===t?.temper&&old.discipline===t?.discipline&&old.drill===t?.drill&&
      old.legacy===t?.legacy&&sameTalents(old,h.talents))return old
    if(!old)size++
    return slots[index]={raw,side:u.side,ffa:u.ffa,gear:u.gear,xp:u.xp,
      hero:h.id,level:h.level,heroXP:h.xp,origin:h.origin,
      style:b?.type,branch:b?.branch,twilight:b?.twilight,
      trained:!!t,attribute:t?.attribute,skill:t?.skill,mastery:t?.mastery,temper:t?.temper,
      discipline:t?.discipline,drill:t?.drill,legacy:t?.legacy,
      talents:{...h.talents},count:Object.keys(h.talents).length,base:null,rank:null}
  }
  function cachedStats(u){
    if(!enabled||!u.hero)return stats(u)
    const e=entry(u,baseRank(u))
    if(!e)return stats(u)
    if(e.rank){hits++;return e.rank}
    misses++
    return e.rank=stats(u)
  }
  // Some engine modules capture the original stats function when loaded.
  // It still calls M.heroStats dynamically. Keep those calls compatible
  // with the FFA hook and never memoize a caller's custom base rank.
  function cachedHero(u,raw){
    if(!enabled||!u?.hero||raw!==baseRank(u))return heroStats(u,raw)
    const e=entry(u,raw)
    if(!e)return heroStats(u,raw)
    if(e.base){heroHits++;return e.base}
    heroMisses++
    return e.base=heroStats(u,raw)
  }
  function uninstall(){
    if(!enabled)return
    enabled=false
    if(M.stats===cachedStats)M.stats=stats
    if(M.heroStats===cachedHero)M.heroStats=heroStats
    active.delete(M)
    slots=[]
    size=0
  }
  clear()
  M.stats=cachedStats
  M.heroStats=cachedHero
  active.add(M)
  return {clear,uninstall,report:()=>({enabled,capacity,size,hits,misses,heroHits,heroMisses})}
}
