import { Color } from 'three'
import { HEROES, FOUNDERS, type FounderId } from './hero'
import type { Shapes } from './models'
import { isLegendary, type Reward } from './rewards'
import { tx, type Text } from './types'

export const HERO_WEAPONS: Record<FounderId, Text[]> = {
  knight: [
    tx('烈日巨剑','Sunfire Greatsword'), tx('冰川晶枪','Glacier Lance'), tx('月牙星刃','Star Crescent'),
    tx('荆棘双锋','Twin Thorns'), tx('樱吹雪','Blossom Sabre'), tx('龙牙断王剑','Kingsbane Fang'),
  ],
  ranger: [
    tx('焰尾长弓','Firetail Bow'), tx('寒隼角弓','Frost Hawk Bow'), tx('弦月巨弓','Crescent Greatbow'),
    tx('翠蔓反曲弓','Ivy Recurve'), tx('春燕花弓','Swallow Bow'), tx('玄羽贯星弓','Ebon Starpiercer'),
  ],
  sorceress: [
    tx('薪火法杖','Pyre Sceptre'), tx('极光冰棱','Aurora Prism'), tx('天穹星盘','Celestial Orrery'),
    tx('碧叶灵珠','Jade Orb'), tx('玫瑰梦轮','Dream Rose'), tx('虚空之瞳','Eye of the Void'),
  ],
  engineer: [
    tx('熔芯重锤','Furnace Maul'), tx('破冰钻枪','Icebreaker Drill'), tx('聚雷双轨炮','Storm Railgun'),
    tx('黄铜轮锯','Brass Buzzsaw'), tx('桃花巧斧','Peachwood Axe'), tx('锻龙战锤','Dragonforge Hammer'),
  ],
  priestess: [
    tx('朝阳圣印','Dawn Seal'), tx('冰弦竖琴','Crystal Lyre'), tx('双翼星杖','Winged Star'),
    tx('新芽圣枝','Sacred Sprout'), tx('莲心灯','Lotus Beacon'), tx('日蚀法轮','Eclipse Disc'),
  ],
  beastcaller: [
    tx('狮牙大斧','Lionfang Axe'), tx('冰熊利爪','Polar Claws'), tx('狼月钩镰','Moonfang Hook'),
    tx('森灵长戟','Forest Halberd'), tx('绯樱鹿角矛','Antler Spear'), tx('兽皇裂地戟','Earthsplitter'),
  ],
}

type Part = Shapes[string][string][number]
type Point = [number,number,number]
const themes = ['sun','rime','luna','grove','rose','wyrm']
const palmHeight: Record<FounderId,number> = {knight:-.27,ranger:-.27,sorceress:-.3,engineer:-.25,priestess:-.3,beastcaller:-.27}

// Geometry in the source model library is shared across battles and with the hall's original outfit.
// Sculta packs parts by joint, without names. Identify hand pieces by their grip-local depth, not array order.
const atWrist = (p:Part) => p.xyz.every((n,i)=>i%3 !== 2 || Math.abs(n) <= .112)
function shieldPiece(p:Part) {
  return (p.color === 0xffc74d || p.color === 0x3375eb) && p.xyz.every((x,i)=>i%3 !== 0 || x < -.1)
}
function mapPoints(part:Part, transform:(x:number,y:number,z:number)=>Point) {
  const xyz = part.xyz.slice()
  for (let i=0; i<xyz.length; i+=3) {
    const [x,y,z] = transform(xyz[i],xyz[i+1],xyz[i+2])
    xyz[i]=x; xyz[i+1]=y; xyz[i+2]=z
  }
  return {...part,xyz}
}

// Mount blossom clusters on the antlers or around the halo. Other mantles become compact
// pauldrons so the silhouette of the class equipment remains legible from above.
function mantlePose(hero:FounderId, theme:string, x:number,y:number,z:number):Point {
  if (hero==='beastcaller' && theme==='rose') return [x*.69+Math.sign(x)*.46,.99+(y-1.08)*.68,z*.62-.08]
  if (hero==='priestess' && theme==='rose') return [x*.8+Math.sign(x)*.14,1.41+(y-1.08)*.84,z*.8]
  return [x*.76,.686+(y-.746)*.66,z*.49+.095]
}

// Tip the wide, flat pieces back so their broad face is visible in the overhead chase view.
function ascendantPose(hero:FounderId, theme:string) {
  const place = classPose(hero,theme)
  if (hero==='engineer') return place
  const tilt = hero==='ranger' ? -.74 : -.64
  const c = Math.cos(tilt), s = Math.sin(tilt)
  return (u:number,v:number,w:number):Point=>{
    const [x,y,z]=place(u,v,w)
    const height = y-.746, depth = z+.347
    return [x,.906+height*c-depth*s,-.187+height*s+depth*c]
  }
}
function classPose(hero:FounderId, theme:string) {
  const offset = FOUNDERS.indexOf(hero)*2-5
  const tilt = hero==='engineer' ? (theme==='luna' ? .34 : -.31) : (theme==='rose' ? -.39 : .39)
  const c = Math.cos(tilt), s = Math.sin(tilt)
  return (u:number,y:number,z:number):Point=>{
    const x = u-offset
    switch (hero) {
      case 'sorceress': return [x*c-(y-1.157)*s, 1.157+x*s+(y-1.157)*c, z]
      case 'ranger': {
        const sweep = (Math.abs(x)-.2)*(theme==='rose' ? -.305 : theme==='luna' ? .39 : .08)
        return [x,y+sweep,z-.45*sweep]
      }
      case 'engineer': {
        // Turn the muzzles in opposite directions while keeping the geared mounts in place.
        const a = Math.abs(x)-.678, b = z+.335
        return [Math.sign(x)*(.667+a*c+b*s),y,-.335+b*c-a*s]
      }
      case 'priestess': return theme==='rose' ? [x,1.07+(y-1.07)*.79,z] : [x,y,z]
      case 'beastcaller': {
        const height = theme==='rime' ? .56 : theme==='rose' ? .82 : 1
        return [x,.865+(y-.865)*height,z+(1-height)*.23]
      }
      case 'knight': return [x,y,z]
    }
  }
}

/** Install a weapon in the existing shoulder socket, then fit class equipment and themed regalia.
 * The rack offsets in the source models are for the six-up Sculta preview only. */
export function fitHero(source:Shapes, dressed:Shapes, reward:Reward) {
  const hero = reward.hero
  if (!hero) return
  const key = HEROES[hero].model, model = dressed[key], base = source[key]
  if (!base || !model || model === base) return
  const v = reward.variant, theme = themes[v], rack = v - 2.5
  const [main,edge,light] = reward.colors.map(c=>new Color(c).getHex())
  const night = new Color(main).multiplyScalar(.22).getHex()
  const legendary = isLegendary(reward)
  function fit(id:string, place:(x:number,y:number,z:number)=>Point, group=theme) {
    return (source[id]?.[group] ?? []).map(p=>{
      const color = p.glow ? light : p.metal ? edge : p.color===0x26293b ? night : main
      return {...mapPoints(p,place),color}
    })
  }
  // Keep even the outer corners of the broad hammers within the .72 m shoulder sweep.
  const arm = fit('arsenal-'+hero, (x,y,z)=>[(x-rack)*.95+.015,(y-.45)*.95+palmHeight[hero],z*.95+.021])
  if (arm.length) model.arm = [...model.arm.filter((_,i)=>atWrist(base.arm[i])),...arm]
  const regalia = fit('regalia-crests', (x,y,z)=>[x-rack,y+(hero==='sorceress'?1.18:1.11),z])
  if (legendary && hero !== 'knight') {
    for (let i=base.body.length; i<model.body.length; i++) {
      model.body[i] = mapPoints(model.body[i],(x,y,z)=>mantlePose(hero,theme,x,y,z))
    }
  }
  if (hero==='ranger' || hero==='knight') {
    const accessory = fit(hero==='ranger' ? 'regalia-bows':'regalia-shields', (x,y,z)=>[x-rack,y,z])
    if (accessory.length) {
      model.body = model.body.filter((_,i)=>{
        const p = base.body[i]
        if (!p) return true
        return hero==='knight' ? !shieldPiece(p) : p.color!==0xcc8a45 && p.color!==0xf0e8d1
      })
      model.body.push(...accessory)
    }
  }
  model.body.push(...regalia)
  if (legendary) model.body.push(...fit('regalia-ascent',ascendantPose(hero,theme),hero))

  // Seat the same crest and raised weapon on the original drake rider, keeping both wing pivots.
  const dragon = dressed.herodrake
  if (!dragon || dragon === source.herodrake) return
  const ride = (x:number,y:number,z:number):Point=>[x*.7,(y-.43)*.7+.2,z*.7+.16]
  dragon.body.push(...regalia.map(p=>mapPoints(p,ride)))
  if (arm.length) {
    dragon.body = dragon.body.filter((_,i)=>{
      const old = source.herodrake.body[i]
      if (!old) return true
      return old.color !== 0xfff2b8 && !(old.color===0xffc74d &&
        old.xyz.every((n,j)=>j%3===0 ? n>.25 : j%3!==1 || n>.72))
    })
    // Lift the horizontal grip. This proper rotation preserves triangle winding.
    dragon.body.push(...arm.map(p=>mapPoints(p,(x,y,z)=>[.35+(x-.015)*.93,.732+(z-.021)*.93,.223-(y-palmHeight[hero])*.93])))
  }
}
