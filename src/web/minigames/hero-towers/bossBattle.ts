import { callsAgain } from './brewing'
import { ASCEND_SECONDS, bossProfile, breakPercent, type BossCast, type BossDuel, type BossEvent, type BossSkill, type BossZone } from './bossDuels'
import { FINISHER_HP, type BossBond } from './endlessBosses'
import type { Engine, Enemy, Unit } from './engine'
import type { Point } from './types'

interface Actions {
  emit: (ev: BossEvent) => void
  road: (e: Enemy, at: number) => Point
  move: (e: Enemy, at: number) => void
  hit: (u: Unit, damage: number) => void
  jam: (e: Enemy, pads: number[]) => void
  freeze: (pad: number) => void
}
const distance = (a: Point,b: Point) => Math.hypot(a.x-b.x, a.z-b.z)
const inside = (u: Point, zones: BossZone[]) => zones.some(z => distance(u,z) <= z.r)
const circle = (p: Point, r: number): BossZone => ({x:p.x, z:p.z, r})
const ward = (e: Enemy) => { e.ward = Math.max(e.ward,.34); e.wardT = Math.max(e.wardT,4) }
const haste = (e: Enemy) => { e.hasteMul = Math.max(e.hasteMul,1.36); e.hasteT = Math.max(e.hasteT,4) }

/** All timers use fixed battle ticks. The event stream is cosmetic. The cast owns
 * its immutable target circles, so moving a hero really does dodge the blow. */
export class BossBattle {
  constructor(private game: Engine, private actions: Actions) {}

  private show(e: Enemy, stage: BossEvent['stage'], cast?: BossCast, zones = cast?.zones ?? []) {
    const {phase,profile} = e.duel!
    const skill = cast?.skill ?? (phase === 1 ? profile.first : profile.second)
    this.actions.emit({t:'duel',stage,by:e.id,kind:e.kind,tier:e.def.boss!,phase,aspect:profile.aspect,
      cooperation:!!cast?.partners?.length, partners:cast?.partners,
      finisher:!!cast && cast.skill === e.duel!.bond?.encounter.finisher,
      art:skill.art,chapter:profile.chapter,x:e.x,y:e.y,z:e.z,zones,
      duration:cast?.duration ?? (stage === 'transform' ? ASCEND_SECONDS : 0)})
  }

  enter(e: Enemy, bond?: BossBond) {
    const profile = bossProfile(e.kind)
    if (!profile) return
    // Staged entrances give the guard the first ward and leave room for the leader.
    const cooldown = bond?.member.role === 'shield' ? 1.45 : bond?.member.role === 'herald' ? 3 : 2.2
    e.duel = {profile, phase:1, cooldown, ascendT:0, casts:0, bond}
    this.show(e,'enter')
  }

  private cancel(e: Enemy) {
    const d = e.duel!
    if (!d.cast) return
    this.show(e,'interrupt',d.cast)
    d.cast = undefined
    d.cooldown = 5
  }

  private transform(e: Enemy) {
    const d = e.duel!
    if (d.phase === 2) return
    this.cancel(e)
    d.phase = 2
    d.ascendT = ASCEND_SECONDS
    d.releasedAt = undefined
    d.cooldown = .25
    d.rush = undefined
    d.casts = 0
    e.mendT = e.pauseT = e.chargeT = 0
    e.roarT = Math.max(6,e.roarT)
    e.attackAnim = 0
    this.show(e,'transform')
  }

  damage(e: Enemy, damage: number) {
    const d = e.duel!
    if (e.hp <= 0) {
      if (d.cast?.partners) this.cancel(e)
      if (d.bond) {
        // Dropping either end breaks the link, even if that boss can revive.
        for (const ally of this.game.enemies) {
          if (ally.duel?.cast?.partners?.includes(e.id)) this.cancel(ally)
        }
      }
      d.cast = undefined
      d.rush = undefined
      return
    }
    if (e.hp <= e.maxHp * .5 && d.phase === 1) this.transform(e)
    else if (d.cast && (d.cast.broken += damage) >= d.cast.threshold) this.cancel(e)
  }

  revive(e: Enemy) {
    this.transform(e)
    e.duel!.cooldown = .5
  }
  death(e: Enemy) { this.show(e,'death') }

  // No two big attacks begin on the same tick. Aim is fixed before any FX fire.
  update(e: Enemy, dt: number) {
    const d = e.duel!
    if (d.phase === 1 && e.hp <= e.maxHp * .5) this.transform(e)
    if (d.ascendT > 0) { d.ascendT = Math.max(0,d.ascendT-dt); return true }
    if (d.rush) {
      const rush = d.rush
      rush.t = Math.min(1,rush.t+dt/.42)
      this.actions.move(e, rush.from + (rush.to-rush.from)*rush.t)
      if (rush.t >= 1) {
        this.show(e,'impact',undefined,rush.zones)
        this.strike(e, rush.zones, .85, .28)
        d.rush = undefined
      }
      return true
    }
    if (d.cast) {
      if (e.stunT > 0 || d.cast.partners?.some(id => this.game.enemy(id)?.dead !== false)) this.cancel(e)
      else if ((d.cast.remaining -= dt) <= 0) {
        const cast = d.cast
        d.cast = undefined
        d.cooldown = cast.partners ? 4.5 : d.phase === 2 ? 6.2 : 8.1
        e.attackAnim = 0
        d.releasedAt = e.age
        this.show(e,'release',cast)
        this.release(e,cast)
      }
      return true
    }
    if (d.profile.siege) e.cds.jam -= dt
    const bond = d.bond
    const finisher = bond?.member.role === 'leader' && !bond.finisherUsed && e.hp <= e.maxHp * FINISHER_HP
      ? bond.encounter.finisher : undefined
    if (((d.cooldown -= dt) > 0 && !finisher) || e.pauseT > 0 || e.stunT > 0 || e.mendT > 0 || e.combat?.cast) return false
    if (this.game.enemies.some(o => !o.dead && o !== e && o.duel?.cast)) return false
    // Preserve each boss's signature opening after transforming. An interrupt
    // consumes the linked cast for this phase, even if the other ally survives.
    if (bond && finisher) {
      d.cast = this.aim(e,d,finisher,[])
      bond.finisherUsed = true
    } else if (bond && d.phase === 2 && d.casts === 0) {
      // If a silence or a dash has no valid target, a link is still possible.
      d.cast = this.aim(e,d,d.profile.second)
    }
    if (!d.cast && bond && bond.usedPhase !== d.phase) {
      const allies = this.game.enemies.filter(o => !o.dead && o !== e && o.duel?.bond?.wave === bond.wave &&
        (bond.member.role === 'leader' || o.duel.bond.member.role === 'leader'))
      if (allies.length || bond.encounter.members.length === 1) {
        d.cast = this.aim(e,d,bond.member.skill,allies)
        bond.usedPhase = d.phase
      }
    }
    if (!d.cast) {
      const siege = d.casts > 0 && d.profile.siege && e.cds.jam <= 0 ? d.profile.siege : undefined
      if (siege) e.cds.jam = e.def.jam!.cd
      const skill = d.phase === 1 ? d.profile.first : d.profile.second
      const idle = skill.art === 'summon' && this.game.level.veterans && !callsAgain(e,this.game.enemies)
      d.cast = (siege && this.aim(e,d,siege)) || (idle ? undefined : this.aim(e,d,skill))
    }
    if (!d.cast) { d.cooldown = 1; return false }
    d.casts++
    this.show(e,'windup',d.cast)
    return true
  }

  private aim(e: Enemy, d: BossDuel, skill: BossSkill, partners?: Enemy[]): BossCast | undefined {
    const game = this.game
    const tier = e.def.boss!, radius = 1.7 + tier * .32
    const zones: BossZone[] = []
    const cast: BossCast = {skill,zones, duration:skill.windup, remaining:skill.windup, broken:0,
      threshold:e.maxHp * breakPercent(tier,d.profile.chapter) / 100}
    const road = (offset: number) => Math.max(0, Math.min(game.paths[e.path].length - 2.5, e.dist+offset))
    const line = (offsets: number[], r: number) => {
      cast.roads = offsets.map(road)
      for (const at of cast.roads) zones.push(circle(this.actions.road(e,at),r))
    }
    const target = () => game.hero.unit.dead ? this.actions.road(e,road(3)) : game.hero.unit
    const hunt = (n: number, r: number) => {
      zones.push(circle(target(),r))
      for (const u of game.units) {
        if (zones.length >= n) break
        if (!u.dead && distance(e,u) < 11 && !inside(u,zones)) zones.push(circle(u,r))
      }
      for (let i = 0; zones.length < n; i++) zones.push(circle(this.actions.road(e,road(2+i*3)),r))
    }
    const batteries = (n: number, r: number, source = e) => {
      const pads = game.level.map.pads
      const order = pads.map((_,i)=>i).filter(i => distance(source,pads[i]) <= 11 && !game.jamOf(i) && !cast.pads?.includes(i) &&
        (game.towers[i] || (skill === d.profile.siege && e.def.jam?.mode !== 'ice' && game.padState[i] === 'open')))
      order.sort((a,b) => (game.towers[b]?.damage ?? -1) - (game.towers[a]?.damage ?? -1)
        || distance(source,pads[a])-distance(source,pads[b]))
      const selected = order.slice(0,n)
      cast.pads = [...(cast.pads ?? []), ...selected]
      for (const i of selected) zones.push(circle(pads[i],r))
    }
    if (partners) {
      cast.partners = partners.map(o => o.id)
      if (skill === d.bond!.encounter.finisher) {
        if (skill.art === 'drain') hunt(4,2.25)
        else {
          batteries(3,2.1)
          zones.push(circle(target(),2.45))
        }
      } else if (skill.art === 'ward' || skill.art === 'haste') {
        zones.push(circle(partners[0],4))
      } else {
        zones.push(circle(target(),2))
        for (const source of [e,...partners]) {
          if (skill.art === 'storm') batteries(1,2,source)
          else zones.push(circle(this.actions.road(source,Math.min(game.paths[source.path].length,source.dist + 3)),2))
        }
      }
      return cast
    }
    if (skill === d.profile.siege) {
      batteries(e.def.jam!.count,1.35)
      return zones.length ? cast : undefined
    }
    const finale = d.phase === 2 && d.profile.chapter ? e.kind : ''
    switch (finale) {
      case 'bridgeTroll': line([1,4,7],2); break
      case 'lanternBrood': case 'avalancheOgre': case 'abyssSpawn': hunt(3,2.1); break
      case 'redsandPharaoh': case 'blazePhoenix': case 'rotheart': line([3,-2],1.7); break
      case 'glacierColossus': batteries(2,1.6); break
      case 'obeliskWarden': {
        batteries(1,2)
        const p = zones[0] ?? e
        if (!zones.length) zones.push(circle(p,2))
        for (const [dx,dz] of [[3,0],[-3,0],[0,3],[0,-3]]) zones.push({x:p.x+dx,z:p.z+dz,r:1.65})
        break
      }
      case 'cannonQueen': case 'demonKing':
        batteries(2,1.9)
        while (zones.length < 2) zones.push(circle(this.actions.road(e,road(3+zones.length*3)),1.9))
        zones.push(circle(target(),2.25))
        if (finale === 'demonKing') zones.push(circle(e,3))
        break
      case 'abyssMinotaur': line([1.4,2.8,4.2],1.85); break
      case 'magmaTyrant': line([-3.2,0,3.2],2.3); break
      case 'thornshard': zones.push(circle(e,3), circle(target(),2)); break
      case 'rogueArchmage': line([0,3.6],2.6); break
      case 'ninetail': line([0,2,4],1.65); break
      case 'dragonfireWarlord': line([0,2.8,5.6,8.4],2); break
      case 'evernightQueen': batteries(3,2.4); break
      default:
        switch (skill.art) {
          case 'crush': zones.push(circle(e,radius+.65)); break
          case 'volley': hunt(tier === 3 ? 2 : 1,radius*.82); break
          case 'nova': line([0,3.5],radius); break
          case 'bind': case 'drain': hunt(1,radius); break
          case 'silence': batteries(tier === 3 ? 2 : 1,2.2); break
          case 'charge': case 'blink': line([2+tier*.45],radius); break
          case 'summon': line([2],1.7); break
          case 'ward': case 'haste': zones.push(circle(e,radius+2)); break
          case 'storm': hunt(3,radius*.8); break
        }
    }
    if (skill.art === 'charge' || skill.art === 'blink') {
      cast.land = cast.roads!.at(-1)
      if (cast.land! <= e.dist || e.dist > game.paths[e.path].length - 6) return
    }
    return zones.length ? cast : undefined
  }

  /** Multiple overlapping circles cannot shotgun a single defender. */
  private strike(e: Enemy, zones: BossZone[], scale: number, stun: number) {
    let caught = 0
    for (const u of this.game.units) {
      if (u.dead || !inside(u,zones)) continue
      caught++
      u.stunT = Math.max(u.stunT,stun)
      const power = (15 + 13*e.def.boss!) * e.dmgMul * scale
      this.actions.hit(u, Math.min(power, u.maxHp * (u.role === 'hero' ? .32 : .8)))
    }
    return caught
  }

  private release(e: Enemy, cast: BossCast) {
    const d = e.duel!, {zones,skill,roads} = cast
    const special = d.phase === 2 && d.profile.chapter ? e.kind : ''
    const game = this.game
    if (skill === d.profile.siege) { this.actions.jam(e,cast.pads!); return }
    const silence = (t: number) => {
      for (const tower of game.towers) if (tower && inside(tower,zones)) tower.disabledT = Math.max(t,tower.disabledT)
    }
    const reinforcements = (kind: string, at: number, n: number) => Array.from({length:n},(_,i) => {
      const u = game.spawnEnemy(kind,e.path,Math.max(0,at - Math.floor(i/2)*.5),i%2 ? .35 : -.35)
      u.pauseT = .25
      u.caller = e.id
      return u
    })
    const siphon = (count: number) => { e.hp = Math.min(e.maxHp,e.hp + e.maxHp * Math.min(3,count)*.02) }
    if (cast.partners) {
      if (skill === d.bond!.encounter.finisher) {
        if (skill.art === 'drain') siphon(this.strike(e,zones,1.1,.35))
        else { this.strike(e,zones,1.25,1); silence(3) }
      } else if (skill.art === 'ward' || skill.art === 'haste') {
        const leader = game.enemy(cast.partners[0])!
        const empower = (o: Enemy) => {
          if (skill.art === 'ward') ward(o)
          else { o.slowF = 1; o.slowT = 0; haste(o) }
        }
        empower(leader)
        let remaining = 6
        for (const o of game.enemies) {
          if (o.dead || o.def.boss || !inside(o,zones)) continue
          empower(o)
          if (!--remaining) break
        }
      } else if (skill.art === 'bind') this.strike(e,zones,.65,1.5)
      else { this.strike(e,zones,.95,.35); silence(2) }
      return
    }
    switch (skill.art) {
      case 'crush':
        if (this.strike(e,zones,1,special ? 1.45 : .8) && special === 'thornshard') ward(e)
        break
      case 'bind':
        if (this.strike(e,zones,.45,1.35) && special === 'lanternBrood') reinforcements('spiderling',e.dist,2)
        break
      case 'volley': this.strike(e,zones,1.15,special === 'avalancheOgre' ? 1.3 : 0); break
      case 'drain': siphon(this.strike(e,zones,.76,0)); break
      case 'storm': {
        const hurt = this.strike(e,zones,.92,.28)
        silence(1.8)
        if (special === 'demonKing') siphon(hurt)
        break
      }
      case 'nova':
        if (this.strike(e,zones,.9,.56)) {
          if (special === 'magmaTyrant') haste(e)
          if (special === 'cragshell') ward(e)
        }
        break
      case 'silence':
        if (special === 'glacierColossus') for (const pad of cast.pads!) this.actions.freeze(pad)
        else silence(2.5)
        if (special === 'evernightQueen') this.strike(e,zones,.5,1.2)
        break
      case 'ward': case 'haste':
        for (const o of game.enemies) if (!o.dead && inside(o,zones)) {
          if (skill.art === 'ward' || special === 'rebelWarlord') ward(o)
          if (skill.art === 'haste') haste(o)
        }
        break
      case 'summon':
        for (const at of roads!) {
          const kind = special === 'redsandPharaoh' ? 'skeleton' : special === 'blazePhoenix' ? 'bat'
            : special === 'rotheart' ? 'mudling' : e.def.summon?.kind ?? (e.def.flying ? 'bat' : 'wolf')
          for (const u of reinforcements(kind,at,2)) {
            if (special === 'redsandPharaoh') ward(u)
            if (special === 'blazePhoenix' || (special === 'rotheart' && at < e.dist)) haste(u)
          }
        }
        break
      case 'blink':
        if (special === 'ninetail') for (const at of roads!.slice(0,-1)) reinforcements('wolf',at,1)
        if (special === 'rogueArchmage') silence(1.7)
        this.actions.move(e,cast.land!)
        this.strike(e,zones,.75,.35)
        break
      case 'charge':
        d.rush = {from:e.dist,to:cast.land!,t:0,zones}
        this.actions.move(e,e.dist)
        break
    }
  }
}
