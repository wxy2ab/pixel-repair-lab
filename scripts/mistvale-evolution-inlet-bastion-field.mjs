// Public features at decision time. Never read a hidden cell or a
// later recruiting view to decide whether to invest in round one.
import {matrix} from './mistvale-evolution-role-matrix.mjs'
const sum=(a,f)=>a.reduce((v,t)=>v+Number(f(t)),0)
const max=(a,f)=>Math.max(0,...a.map(f))
const shield=t=>['armor','line'].includes(t.role)
export function relations(M,v){
  const s=M.v4Visible(v),{own,foes,pairs}=matrix(M,v)
  const lord=own.find(t=>t.type==='leader')
  if(!lord)return null
  const d=M.distance,layer=M.mapOf(s),map=layer.layers?.[lord.z]??layer
  const allies=own.filter(u=>u!==lord&&!u.guard&&u.z===lord.z)
  const enemies=foes.filter(u=>!u.wild&&!u.guard&&u.z===lord.z)
  const active=new Set(enemies.map(u=>u.id))
  const against=pairs.filter(p=>active.has(p.b)&&p.distance!==null)
  const near=allies.filter(u=>d(u,lord)<=3)
  const exposed=against.filter(p=>p.a===lord.id)
  const enemy=t=>Math.min(40,...enemies.map(u=>d(t,u)))
  const friends=t=>Math.min(40,...allies.map(u=>d(t,u)))
  const occupied=new Set([...own,...foes].filter(u=>u.z===lord.z).map(u=>u.x+'/'+u.y))
  const terrain={seen:0,blocks:0,bridges:0,road:0,fort:0,trees:0,hills:0,villages:0,
    gaps:0,pass:0,nearCover:0,meeting:0,goodMeeting:0,access:0,flanks:0}
  for(let y=0;y<map.h;y++)for(let x=0;x<map.w;x++){
    const p={x,y,z:lord.z}
    if(s.fog&&!M.explored(s,p))continue
    const tile=map.tiles[y][x],gap=d(p,lord),cover='fhck'.includes(tile)
    terrain.seen++
    terrain.bridges+=+(tile==='b');terrain.road+=+(tile==='r');terrain.fort+=+('ck'.includes(tile))
    terrain.hills+=+(tile==='h');terrain.trees+=+(tile==='f');terrain.villages+=+(tile==='v')
    if('mw'.includes(tile)){terrain.blocks++;continue}
    if(gap===1&&!occupied.has(x+'/'+y))terrain.gaps++
    if(gap<=3){terrain.pass++;terrain.nearCover+=+cover}
    if(!enemies.length||gap>14)continue
    const us=Math.min(gap,friends(p)),them=enemy(p)
    // A band of plausible contact, not an exact movement forecast.
    if(Math.abs(us-them)<=2&&us<=10){
      terrain.meeting++;terrain.goodMeeting+=+cover
      terrain.access+=+(us<=them);terrain.flanks+=+(gap<=4)
    }
  }
  const role={own:allies.length,foes:enemies.length,front:sum(near,shield),back:sum(near,u=>u.reach>=2),
    cross:sum(near,u=>u.reach>=2&&near.some(t=>shield(t)&&d(t,u)<=2&&enemy(t)<enemy(u))),
    isolated:sum(allies,u=>!own.some(t=>u!==t&&d(u,t)<=2)),
    healing:sum(near,t=>t.healers.length>0),leaderHeal:lord.healers.length,
    weak:sum(allies,u=>2*u.hp<u.maxHp),cloaked:+(lord.gear==='cloak'),gear:sum(own,t=>!!t.gear),
    enemyFront:sum(enemies,shield),enemyBack:sum(enemies,u=>u.reach>=2),
    ownGround:sum(own,u=>u.ground),enemyGround:sum(enemies,u=>u.ground),
    buffs:sum(own,u=>sum(u.effects,t=>t.power>0)),debuffs:sum(own,u=>sum(u.effects,t=>t.power<0)),
    evasion:lord.evade??0,defense:lord.physicalDefense,magic:lord.magicDefense,
    favorable:sum(against,p=>p.potentialNet>0),adverse:sum(against,p=>p.potentialNet<0),
    kill:max(against,p=>p.forward.kill??0),risk:max(exposed,p=>p.reverse.kill??0),
    damage:sum(exposed,p=>p.reverse.dealt??0),support:max(against,p=>p.forward.potentialFocus),
    attack:max(against,p=>p.potentialNet),danger:max(against,p=>-p.potentialNet),
    distance:enemy(lord),reach:sum(enemies,t=>d(t,lord)<=t.maxMp+t.reach)}
  if(![...Object.values(role),...Object.values(terrain)].every(Number.isFinite))throw Error('Incomplete public field')
  return {terrain,role}
}
