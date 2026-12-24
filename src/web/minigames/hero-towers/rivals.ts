// After level 15 no new towers arrive, so from then on it is the enemy who keeps learning. Each kind here is trained
// against one way of defending: a good answer to some towers, and easy prey for others. Together they see to it that no
// single tower can hold a road alone. What they do in battle is in rivalArts.ts; when they march is in rivalWaves.ts.
import { tx, type EnemyDef, type Text, type TowerKind } from './types'

/** What a rival is trained in. Tower damage does not grow with the campaign, so amounts here are plain damage. */
export type RivalArt =
  /** Arrows and bolts at anyone within r stick in its shield instead, and only this share of them gets through to it. */
  | { kind: 'pavise'; r: number; share: number }
  /** Leaps over a soldier or wall in its way, whenever it had a run-up of `run` metres. For `dash` seconds after it lands
   * its momentum carries it past everybody. */
  | { kind: 'vault'; leap: number; dur: number; run: number; dash: number }
  /** Every blow loses this much, though never more than the share given by floor leaves; steady damage is cut by tick. */
  | { kind: 'ironhide'; flat: number; floor: number; tick: number }
  /** No single blow does more than this. Only the hero's do. */
  | { kind: 'softfist'; cap: number }
  /** Lightning and chains within r all run into it. After `load` of them it sends the charge back into a tower. */
  | { kind: 'rod'; r: number; share: number; load: number; reach: number; daze: number }
  /** A tower makes it out only when it is this near to that tower. A soldier beside it, a fire or a wound gives it away to all. */
  | { kind: 'veil'; near: number; soldier: number; shown: number }
  /** Snatches bomb rats and digs up mines within r. */
  | { kind: 'ratcatcher'; r: number; cd: number; share: number }
  /** Nothing slows, holds, stuns or pushes it, and it throws off the soldier who blocks it. */
  | { kind: 'unmoved'; throwCd: number; stun: number }
  /** Pulls down balloons and unseats riders. */
  | { kind: 'harpoon'; r: number; cd: number }
  /** Under for a while, up for a while. Down there only an earthquake or a mine finds it. */
  | { kind: 'burrow'; under: number; up: number; speed: number; quake: number }
  /** Fire heals it and makes it run. */
  | { kind: 'firebath'; heal: number; haste: number; share: number }
  /** After `learn` of its health lost to one sort of damage it is proof against that sort, until another one bites. */
  | { kind: 'temper'; learn: number; cut: number; forget: number }
  /** Every hit tears one layer of paper, however hard it is, and `layer` is the health one stands for. Blasts only lift it. */
  | { kind: 'kite'; layer: number; every: number }
  /** Arrows, bolts, rockets and every other weapon of a tower glance off its feathers. */
  | { kind: 'ironwing'; share: number }
  /** The dust on its wings swallows the spells and flames of towers. */
  | { kind: 'spellmoth'; share: number }
  /** With its mirror up it throws a tower's spell back; its friends nearby are half covered. */
  | { kind: 'mirror'; up: number; down: number; daze: number; r: number; share: number }
  /** Blasts roll off its roof. */
  | { kind: 'testudo'; share: number }
  /** Sends one raised or summoned soldier back every cd seconds. */
  | { kind: 'requiem'; r: number; cd: number }
  /** Parries nearly everything, then has to sheathe its sword. A hero who holds it draws part of its guard. */
  | { kind: 'flawless'; guard: number; open: number; share: number; held: number; wound: number }

export const RIVAL_ORDER = ['pavise', 'vaulter', 'ironhide', 'softfist', 'nightwalker', 'ironwing', 'spellmoth', 'titan', 'copperman', 'badger', 'harpooner',
  'sapper', 'salamander', 'puppet', 'testudo', 'exorcist', 'mirrormage', 'kite', 'swordsaint'] as const
export type RivalKind = typeof RIVAL_ORDER[number]
export const isRival = (kind: string): kind is RivalKind => (RIVAL_ORDER as readonly string[]).includes(kind)

const rival = (id: RivalKind, name: Text, hp: number, speed: number, armor: number, mr: number, bounty: number, lives: number,
  dmg: [number, number], height: number, art: RivalArt, blurb: Text, more: Partial<EnemyDef> = {}): EnemyDef =>
  ({ id, name, model: id, scale: 1, hp, speed, armor, mr, bounty, lives, dmg, interval: 1.1, height, art, blurb, traits: ['rival'], ...more })

export const RIVALS: Record<RivalKind, EnemyDef> = {
  pavise: rival('pavise', tx('大橹兵', 'Pavise Bearer'), 205, .86, .3, 0, 14, 2, [6, 9], 1.6, { kind: 'pavise', r: 2.3, share: .3 },
    tx('举着一人多高的大木盾，射向身边同伴的箭和弩矢全扎在盾上。让法术和炮弹从盾顶越过去。',
      'Carries a wooden shield taller than a man. Arrows and bolts meant for its neighbours all stick in it. Send spells and shells over the top.')),
  vaulter: rival('vaulter', tx('撑杆跳兵', 'Pole Vaulter'), 88, 1.48, 0, 0, 7, 1, [4, 6], 1.2, { kind: 'vault', leap: 4.6, dur: .85, run: 10, dash: 1.5 },
    tx('一根长杆，跃过拦路的士兵和城墙。再次起跳要先助跑 10 米，把两道防线靠近摆，第二道就能接住它。',
      'With its long pole it leaps soldiers and walls. The next jump needs a run-up of 10 m, so two lines close together will catch it.')),
  ironhide: rival('ironhide', tx('铁皮犀', 'Ironhide Rhino'), 290, .92, .1, .1, 20, 2, [12, 18], 1.3, { kind: 'ironhide', flat: 14, floor: .15, tick: .4 },
    tx('皮厚得像锅底，每一下都要先被抵掉 14 点伤害。小箭和火苗挠不动它，要用重弩、大炮和法球。',
      'A hide like a cast-iron pan: every blow loses 14 damage before it bites. Arrows and flames tickle. Use bolts, shells and orbs.')),
  softfist: rival('softfist', tx('化劲僧', 'Softfist Monk'), 128, 1.05, 0, 0, 14, 2, [7, 10], 1.25, { kind: 'softfist', cap: 24 },
    tx('四两拨千斤，塔打来的任何一击最多只伤它 24 点。别拿巨弩招呼它，用快箭、火焰和士兵。',
      'It turns force aside: no single shot from a tower takes more than 24. Do not waste great bolts on it. Use quick arrows, flames and soldiers.')),
  nightwalker: rival('nightwalker', tx('影行者', 'Night Walker'), 105, 1.28, 0, .15, 10, 1, [6, 9], 1.25, { kind: 'veil', near: 3.4, soldier: 3, shown: 0.4 },
    tx('走在影子里，每座塔只看得见 3.4 米内的它。被士兵缠住、着火或中招的那一刻，所有塔都能看见。',
      'It walks inside the shadows, and a tower sees it only within 3.4 m. Held by a soldier, burning or just hit, it shows to all of them.')),
  ironwing: rival('ironwing', tx('铁羽鹰', 'Ironfeather Hawk'), 195, 1.35, 0, 0, 14, 1, [0, 0], .8, { kind: 'ironwing', share: .16 },
    tx('一身铁羽，箭、弩和火箭打上去只会打滑。铁怕烧也导电，法术、火焰和闪电能把它打下来。',
      'Feathers of iron: arrows, bolts and rockets just glance off. But iron burns and conducts, so spells, flames and lightning bring it down.'),
    { flying: true, traits: ['air', 'rival'], interval: 1 }),
  spellmoth: rival('spellmoth', tx('噬法蛾', 'Spellmoth'), 170, 1.24, 0, 0, 12, 1, [0, 0], .7, { kind: 'spellmoth', share: .14 },
    tx('翅膀上的磷粉专吃法术，火焰和闪电也不放过。它的身子软得很，一箭就穿。',
      'The dust on its wings feeds on spells, and on flames and lightning too. Its body is soft: an arrow goes straight through.'),
    { flying: true, traits: ['air', 'rival'], interval: 1 }),
  copperman: rival('copperman', tx('引雷铜人', 'Copper Sentinel'), 310, .7, .35, .1, 20, 2, [10, 15], 1.65,
    { kind: 'rod', r: 3.6, share: .12, load: 6, reach: 5, daze: 2.2 },
    tx('头顶一根引雷针，附近的闪电和锁链全被它引走，攒够六道还会还给你一道。用法球和重弩先砸开它。',
      'The rod on its head draws all lightning and every binding chain nearby. After six bolts it sends one back. Break it first with orbs and heavy bolts.')),
  titan: rival('titan', tx('磐石力士', 'Stonefoot Titan'), 440, .7, .2, .2, 28, 3, [16, 24], 1.95, { kind: 'unmoved', throwCd: 3.2, stun: 1.4 },
    tx('脚下生根，减速、定身、眩晕和击退对它都没用，挡路的士兵会被它甩开。只能靠硬火力。',
      'Its feet grip like roots: slows, snares, stuns and shoves do nothing, and it tosses aside whoever blocks it. Only firepower helps.')),
  badger: rival('badger', tx('捕鼠獾', 'Ratcatcher Badger'), 165, 1, .2, 0, 12, 1, [7, 11], 1.1, { kind: 'ratcatcher', r: 2.8, cd: 1.1, share: .3 },
    tx('见到爆炸鼠就两眼放光，扑上去按灭引信，还会挖出路上的地雷。除此之外没有别的本事，换一种塔就能对付。',
      'Its eyes light up at a bomb rat: it pounces and pinches out the fuse, and digs up mines too. That is all it can do: use another sort of tower.')),
  harpooner: rival('harpooner', tx('鱼叉手', 'Harpooner'), 150, .95, .15, 0, 13, 1, [5, 8], 1.3, { kind: 'harpoon', r: 5.6, cd: 3.2 },
    tx('一叉就能把气球拽下来，也能把骑射手钩下马。它自己很脆，用法术和重弩先点掉它。',
      'One throw brings down a balloon or hooks a rider off the saddle. It is frail itself: pick it off first with spells and heavy bolts.'),
    { escort: true }),
  sapper: rival('sapper', tx('掘地工兵', 'Tunnel Sapper'), 122, 1.1, .15, 0, 11, 2, [6, 9], 1, { kind: 'burrow', under: 3, up: 2.5, speed: 1.3, quake: 2 },
    tx('一会儿钻进地下，一会儿冒出来换气。它在地下时炮弹和士兵都够不着，地震塔却能把它震出来，伤害翻倍。',
      'It digs, then comes up for air. Shells and soldiers cannot touch it down there, but a quake shakes it out and hurts it twice as much.')),
  salamander: rival('salamander', tx('火蜥蜴', 'Salamander'), 160, 1.18, 0, .3, 11, 1, [6, 10], .75, { kind: 'firebath', heal: .03, haste: 1.3, share: .08 },
    tx('在火里洗澡的蜥蜴，烧它等于给它回血，还会越跑越快。换箭塔、炮塔，或者用冰。',
      'It bathes in fire. Burning it heals it and makes it run. Use arrows and shells, or ice.')),
  puppet: rival('puppet', tx('百炼傀儡', 'Tempered Puppet'), 350, .8, .12, .12, 24, 3, [12, 18], 1.7, { kind: 'temper', learn: .14, cut: .75, forget: .09 },
    tx('同一种伤害挨多了，它就炼成一层不怕这种伤害的壳：发青不怕箭炮，发紫不怕魔法。物理和魔法要轮着打。',
      'Hit it long enough with one sort of damage and it forges a skin against it: blue for weapons, purple for spells. Mix both and it never settles.')),
  testudo: rival('testudo', tx('龟甲攻城车', 'Testudo'), 540, .56, .3, 0, 34, 4, [18, 26], 1.75, { kind: 'testudo', share: .22 },
    tx('铜瓦车顶把爆炸全弹开，车里还藏着六名士兵。用魔法塔和重弩拆车，再用炮火收拾下车的人。',
      'Blasts roll off its bronze roof, and six soldiers ride inside. Take the cart apart with magic and bolts, then shell the crew.'),
    { spawnOnDeath: { kind: 'legionary', count: 6 }, interval: 1.6 }),
  exorcist: rival('exorcist', tx('镇魂师', 'Requiem Priest'), 150, .95, 0, .3, 14, 1, [5, 8], 1.45, { kind: 'requiem', r: 3.6, cd: 2.4 },
    tx('摇一声铃，就送走一名骷髅、精灵或召来的帮手。凡人步兵和骑兵不怕它，箭塔也能远远点名。',
      'One ring of its bell sends a skeleton, an elf or a summoned friend back home. Footmen and riders do not mind it, and arrows reach it from afar.'),
    { escort: true }),
  mirrormage: rival('mirrormage', tx('镜甲术士', 'Mirror Mage'), 155, .95, .05, .3, 16, 2, [5, 8], 1.5,
    { kind: 'mirror', up: 4.5, down: 3.5, daze: 1.3, r: 2.2, share: .5 },
    tx('镜子亮着时，打向它的法术会弹回去，把施法的塔晃得停手。等镜子暗下去再放魔法，或者直接用箭和炮。',
      'While its mirror shines, spells bounce back and dazzle the tower that cast them. Wait until it dims, or use arrows and shells.')),
  kite: rival('kite', tx('纸鸢', 'Paper Kite'), 40, 1.32, 0, 0, 3, 1, [0, 0], .6, { kind: 'kite', layer: 45, every: .5 },
    tx('一层层糊起来的纸鸢，再重的一击也只打穿一层，爆炸的气浪还会把它托高。用快箭、火焰和闪电一层层撕。',
      'Paper upon paper: the heaviest shot goes through one layer, and a blast only lifts it higher. Tear it down with quick arrows, flames and lightning.'),
    { flying: true, traits: ['air', 'rival'], interval: 1 }),
  swordsaint: rival('swordsaint', tx('无瑕武圣', 'Flawless Swordsaint'), 600, .95, .3, .3, 60, 5, [24, 34], 1.75,
    { kind: 'flawless', guard: 6, open: 2.8, share: .1, held: .5, wound: 1.6 },
    tx('一剑能挡下箭、炮和法术，几乎没有破绽。挡满六招要收剑换气，那一刻集中开火。英雄缠住它也能分走它的剑。',
      'One sword that turns arrows, shells and spells alike. After six breaths it must sheathe the blade: fire then. A hero who holds it draws the sword away.'),
    { interval: .9 }),
}

/** First campaign level where each rival marches: one every few levels, where the towers stopped coming. */
export const RIVAL_UNLOCK: Record<RivalKind, number> = {
  pavise: 16, vaulter: 17, ironhide: 18, softfist: 19, nightwalker: 21, ironwing: 23, spellmoth: 25, titan: 26, copperman: 28, badger: 30, harpooner: 32,
  sapper: 36, salamander: 41, puppet: 44, testudo: 46, exorcist: 50, mirrormage: 54, kite: 57, swordsaint: 63,
}

/** Strength of one rival in goblin grunts, the currency waves are budgeted in. */
export const RIVAL_THREAT: Record<RivalKind, number> = {
  pavise: 7.5, vaulter: 3, ironhide: 10.5, softfist: 6, nightwalker: 4.4, ironwing: 10, spellmoth: 8.6, copperman: 11, titan: 15, badger: 5.5, harpooner: 5.5,
  sapper: 5.5, salamander: 5.6, puppet: 13, testudo: 21, exorcist: 6, mirrormage: 7.5, kite: 1.7, swordsaint: 38,
}

export interface RivalFile {
  /** The company it leads, as the start card names it. */
  army: Text
  art: Text
  /** What the player sees and what it does. */
  detail: Text
  counter: Text
  /** Towers whose usual attack achieves little against it, and those that make short work of it. Both are measured in
   * the simulation by tests/hero-towers-rivals.test.ts, so they can stand on the start card and the build menu. */
  blunts: TowerKind[]
  answers: TowerKind[]
}
export const RIVAL_FILES: Record<RivalKind, RivalFile> = {
  pavise: { army: tx('断箭营', 'Arrowbreak Host'), art: tx('立橹', 'Standing shield'),
    detail: tx('射向 2.3 米内同伴的箭和弩矢都由大橹接下，自己也只受三成。', 'Arrows and bolts at allies within 2.3 m hit its shield instead, and it takes only 30% of them.'),
    counter: tx('法球、火焰和曲射的炮弹越过盾牌。眩晕它时盾牌也会放下。', 'Orbs, flames and lobbed shells pass over the shield. A stun lowers it.'),
    blunts: ['archer', 'ballista', 'outriders'], answers: ['mage', 'fire', 'lightning', 'binding', 'elemental'] },
  vaulter: { army: tx('飞渡营', 'Leapover Band'), art: tx('撑杆一跃', 'Vault'),
    detail: tx('碰到士兵或城墙就跃过 4.6 米，落地后还能冲 1.5 秒，谁也拦不住。助跑满 10 米才能再跳。', 'Leaps 4.6 m over a soldier or wall, and its momentum carries it on for 1.5 s when it lands. It needs 10 m to run up for the next jump.'),
    counter: tx('把兵营前后隔 8 到 12 米摆成两道，第二道接得住它。定身和拦住都会打断助跑。它没有甲，塔打它很疼。', 'Set two lines of soldiers 8 to 12 m apart and the second one catches it. Snares and blockers cost it the run-up. It has no armor at all.'),
    blunts: ['barracks', 'cavalry', 'necro'], answers: ['archer', 'cannon', 'lightning', 'mage'] },
  ironhide: { army: tx('铁犀营', 'Ironhide Herd'), art: tx('厚皮', 'Thick hide'),
    detail: tx('每一击先扣掉 14 点伤害，至少留下 15%。灼烧和毒只剩四成。', 'Every blow loses 14 damage, though at least 15% always lands. Burns and poison are cut to 40%.'),
    counter: tx('一击越重越划算：重弩、炸弹、元素塔和火箭。', 'The heavier the blow the better: ballistas, bombs, elemental orbs and rockets.'),
    blunts: ['archer', 'barracks', 'binding', 'lightning', 'fire', 'elves', 'cavalry', 'necro', 'balloon', 'outriders'], answers: ['ballista', 'bomb', 'elemental', 'rocket'] },
  softfist: { army: tx('化劲宗', 'Softfist School'), art: tx('卸力', 'Turning aside'),
    detail: tx('塔的每一击最多造成 24 点伤害，英雄不受此限。', 'No single shot from a tower does more than 24 damage. The hero’s blows are not limited.'),
    counter: tx('次数比力道有用：箭塔、火焰塔、士兵，还有英雄。', 'Many hits beat hard ones: archers, flames, soldiers and the hero.'),
    blunts: ['mage', 'cannon', 'bomb', 'ballista', 'quake', 'elemental', 'rocket', 'ratnest'], answers: ['archer', 'barracks', 'binding', 'fire', 'elves', 'outriders'] },
  nightwalker: { army: tx('夜行客', 'Nightfolk'), art: tx('踏影', 'Shadow step'),
    detail: tx('每座塔只看得见 3.4 米内的它。中招后的 0.4 秒里，所有塔都看得见。', 'Each tower sees it only within 3.4 m. For 0.4 s after a hit, all of them do.'),
    counter: tx('射得快的塔能一直盯住它。士兵、火焰和毒会让它无处可藏，地震塔不用看见也打得到。', 'Quick towers keep it in sight. Soldiers, fire and poison leave it nowhere to hide, and a quake need not see it at all.'),
    blunts: ['mage', 'ballista', 'ratnest'], answers: ['barracks', 'quake', 'elves', 'cavalry', 'outriders'] },
  ironwing: { army: tx('铁羽营', 'Ironfeather Wing'), art: tx('铁羽', 'Iron feathers'),
    detail: tx('会飞。箭、弩、火箭和气球炸弹对它只剩不到两成，法术照常。', 'It flies. Arrows, bolts, rockets and balloon bombs do less than a fifth, spells do full damage.'),
    counter: tx('防空要有魔法：魔法塔、火焰塔、雷电塔、元素塔。', 'Keep magic among your anti-air: mages, flames, lightning or elemental orbs.'),
    blunts: ['archer', 'ballista', 'elves', 'rocket', 'balloon', 'outriders'], answers: ['mage', 'fire', 'lightning', 'binding', 'elemental'] },
  spellmoth: { army: tx('噬法蛾群', 'Spellmoth Swarm'), art: tx('噬法磷粉', 'Spell-eating dust'),
    detail: tx('会飞。塔的法术、火焰、闪电和锁链对它只剩一成多，箭弩照常。', 'It flies. A tower’s spells, flames, lightning and chains do barely a seventh, arrows and bolts do full damage.'),
    counter: tx('防空要有箭弩：箭塔、重弩塔、骑射手、火箭塔。', 'Keep weapons among your anti-air: archers, ballistas, riders or rockets.'),
    blunts: ['mage', 'binding', 'lightning', 'fire', 'elemental'], answers: ['archer', 'ballista', 'elves', 'rocket', 'outriders'] },
  copperman: { army: tx('引雷队', 'Grounding Crew'), art: tx('引雷入地', 'Lightning rod'),
    detail: tx('3.6 米内的闪电和锁链都打在它身上，只伤一成多。吸满六道就放电，让一座塔停 2.2 秒。', 'Takes all lightning and chains within 3.6 m and feels barely a tenth. The sixth bolt sets off a discharge that stops a tower for 2.2 s.'),
    counter: tx('先用魔法塔、火焰塔或重弩打掉铜人，雷电塔和束缚塔就能照常用。', 'Bring it down with mages, flames or ballistas first, and lightning and vines work again.'),
    blunts: ['binding', 'lightning'], answers: ['mage', 'ballista', 'fire'] },
  titan: { army: tx('磐石军', 'Stonefoot Guard'), art: tx('不动如山', 'Unmoved'),
    detail: tx('免疫减速、定身、眩晕、击退和传送，每 3.2 秒甩开一名拦它的士兵。', 'Immune to slows, roots, stuns, shoves and teleports. Throws off a soldier who blocks it every 3.2 s.'),
    counter: tx('留足火力：重弩、魔法塔、火焰塔，别指望控制。', 'Have enough firepower ready: ballistas, mages, flames. Control will not help.'),
    blunts: ['barracks', 'binding', 'quake', 'elves', 'cavalry', 'necro'], answers: ['ballista', 'mage', 'cannon', 'fire', 'rocket'] },
  badger: { army: tx('獾猎队', 'Badger Hunt'), art: tx('捕鼠拆雷', 'Rat hunt'),
    detail: tx('每 1.1 秒扑灭 2.8 米内的一只爆炸鼠或一枚地雷，鼠爆对它只剩三成。', 'Snuffs out a bomb rat or a mine within 2.8 m every 1.1 s, and rat blasts do only 30% to it.'),
    counter: tx('它没有别的本事，会飞的法术、火焰和弩箭都能轻松对付。', 'It knows no other trick. Spells, flames and bolts deal with it easily.'),
    blunts: ['ratnest'], answers: ['mage', 'lightning', 'ballista', 'fire'] },
  harpooner: { army: tx('鱼叉帮', 'Harpoon Crew'), art: tx('飞叉', 'Harpoon'),
    detail: tx('每 3.2 秒把 5.6 米内的一只气球或一名骑射手拽下来。', 'Every 3.2 s it drags down a balloon or a horse archer within 5.6 m.'),
    counter: tx('它走在大队后面，自己很脆。用魔法塔、火焰塔或重弩先点掉它。', 'It walks behind the column and is frail itself. Pick it off first with mages, flames or ballistas.'),
    blunts: ['balloon', 'outriders'], answers: ['mage', 'binding', 'ballista', 'fire'] },
  sapper: { army: tx('地道营', 'Tunnel Corps'), art: tx('掘地', 'Digging'),
    detail: tx('入地 3 秒，出来换气 2.5 秒。地下只有地震和地雷打得到。', 'Three seconds under, two and a half up for air. Down there only quakes and mines reach it.'),
    counter: tx('地震塔把它震出地面，伤害翻倍还会眩晕。冒头时用快塔补刀。', 'A quake tower shakes it out for double damage and a stun. Finish it with quick towers when it surfaces.'),
    blunts: ['barracks', 'cannon', 'bomb', 'cavalry', 'necro', 'balloon'], answers: ['quake', 'mage', 'outriders'] },
  salamander: { army: tx('火浴众', 'Firebathed'), art: tx('浴火', 'Fire bath'),
    detail: tx('火焰伤害只剩不到一成。着火时每秒回复 3% 生命，速度加快三成。', 'Flames do less than a tenth. While it burns it heals 3% of its health a second and runs 30% faster.'),
    counter: tx('这一路先别放火。箭塔、炮塔和冰元素都管用。', 'Keep fire off this road. Archers, cannons and ice all work.'),
    blunts: ['fire', 'elemental'], answers: ['archer', 'cannon', 'bomb', 'ballista', 'quake'] },
  puppet: { army: tx('百炼军', 'Tempered Legion'), art: tx('百炼', 'Tempering'),
    detail: tx('被同一种伤害打掉 14% 生命后，对它减免 75%，直到另一种伤害打掉 9%。', 'After losing 14% of its health to one sort of damage it shrugs off 75% of it, until another sort takes 9%.'),
    counter: tx('看颜色换塔打：青色用魔法，紫色用箭和炮。一条路上两种都要有。', 'Read the color: spells against blue, weapons against purple. Have both on every road.'),
    blunts: [], answers: [] },
  testudo: { army: tx('龟甲营', 'Testudo Column'), art: tx('铜瓦车顶', 'Bronze roof'),
    detail: tx('爆炸、震波和火焰只剩两成多。车毁后跳出六名方阵步兵。', 'Blasts, shocks and flames do barely a fifth. Six legionaries jump out when it breaks.'),
    counter: tx('重弩、魔法塔和火箭单点拆车，后面留一座炮塔收拾下车的人。', 'Pick the cart apart with ballistas, mages and rockets, and keep a cannon behind for the crew.'),
    blunts: ['cannon', 'bomb', 'fire', 'quake', 'balloon', 'ratnest'], answers: ['mage', 'binding', 'ballista', 'elemental'] },
  exorcist: { army: tx('镇魂堂', 'Requiem Choir'), art: tx('镇魂铃', 'Requiem bell'),
    detail: tx('每 2.4 秒送走 3.6 米内的一名骷髅、精灵或召来的帮手。', 'Every 2.4 s it sends home a skeleton, an elf or a summoned friend within 3.6 m.'),
    counter: tx('换成人类步兵或骑兵来挡。箭塔和炮塔可以先把它点掉。', 'Hold the line with human footmen or riders instead. Arrows and shells pick it off.'),
    blunts: ['elves', 'necro'], answers: ['archer', 'barracks', 'cannon', 'ballista'] },
  mirrormage: { army: tx('明镜阵', 'Mirror Circle'), art: tx('镜返', 'Reflection'),
    detail: tx('镜亮 4.5 秒、暗 3.5 秒。亮时弹回塔的法术，让施法的塔停 1.3 秒，身边同伴受的魔法减半。', 'The mirror shines for 4.5 s and is dark for 3.5 s. Lit, it throws a tower’s spell back and stops that tower for 1.3 s; allies beside it take half damage from magic.'),
    counter: tx('用箭、弩、炮打它，镜子挡不住。只有魔法塔时，就等镜子变暗。', 'Arrows, bolts and shells go straight through. With nothing but magic, wait for the mirror to dim.'),
    blunts: ['mage', 'binding', 'lightning', 'fire', 'elemental'], answers: ['archer', 'cannon', 'bomb', 'ballista', 'rocket'] },
  kite: { army: tx('纸鸢阵', 'Kite Flight'), art: tx('千层纸', 'Layered paper'),
    detail: tx('会飞。每次命中只破一层，抵 45 点生命，轻重都一样。爆炸的余波伤不到它，持续伤害每 0.5 秒破一层。', 'It flies. Every hit tears one layer worth 45 health, light or heavy. Blast waves do nothing, and steady damage tears a layer every 0.5 s.'),
    counter: tx('箭塔、火焰塔、骑射手和雷电塔撕得最快。火箭留给别人，炮塔和士兵够不着它。', 'Archers, flames, riders and lightning tear it fastest. Save rockets for others; cannons and soldiers cannot reach it.'),
    blunts: ['rocket'], answers: ['archer', 'lightning', 'fire', 'elves', 'outriders'] },
  swordsaint: { army: tx('无瑕武圣', 'The Flawless One'), art: tx('无瑕剑围', 'Flawless guard'),
    detail: tx('持剑 6 秒，所有伤害只剩一成，控制无效；随后收剑 2.8 秒，受伤加重六成。英雄与它交手时，剑围只挡一半。', 'Sword drawn for 6 s: only a tenth of any damage lands and nothing holds it. Then it sheathes for 2.8 s and takes 60% more. While the hero fights it, the guard stops only half.'),
    counter: tx('让英雄上前缠住它，把炸弹、重弩和大招留到它收剑的那一刻。', 'Send the hero to hold it, and keep bombs, bolts and big skills for the moment it sheathes the sword.'),
    blunts: [], answers: [] },
}

/** What some companies mean for a tower: those that blunt it, and those it makes short work of. */
export function matchup(tower: TowerKind, armies: readonly RivalKind[]) {
  return { down: armies.filter(kind => RIVAL_FILES[kind].blunts.includes(tower)), up: armies.filter(kind => RIVAL_FILES[kind].answers.includes(tower)) }
}

/** Every rival that blunts a tower, by the level they march from. */
export const NEMESES = {} as Record<TowerKind, RivalKind[]>
for (const id of RIVAL_ORDER) for (const kind of RIVAL_FILES[id].blunts) (NEMESES[kind] ??= []).push(id)
