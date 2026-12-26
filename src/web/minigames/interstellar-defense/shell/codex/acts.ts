// What the book shows of the fifty: for everybody one tiny battle for the plain attack and one for the trick. Only who stands where is written
// here; the rest is up to the rules. `show.ts` lets them fight, and the tests check that each of them really does what it is there for.
import { t, type Text } from '../../types'

/** What can be read off such a battle afterwards. See `Tally` in `show.ts`. */
export type Fact = 'hits' | 'met' | 'row' | 'thrown' | 'felled' | 'tricks' | 'blocked' | 'returned' | 'turned' | 'frozen' | 'raised' | 'healed' | 'caged' | 'kept' | 'brood' | 'split' | 'burst' | 'burnt' | 'pinned' | 'spiked' | 'hole' | 'cloud' | 'pillars'
/** Some of one kind: how many, how far ahead of the middle and how far to its right, and how they stand. A `trail` leads away from him, each closer to the next. */
export interface Troop {
  unit: string; n: number; ahead: number; aside: number
  form: 'row' | 'file' | 'heap' | 'trail'; gap: number
  /** Health they begin with, as a share of the whole. */
  hp: number
  /** They walk and look for the enemy as they always do. Whoever does not waits where he is. */
  walks: boolean
}
export interface Act {
  foes: readonly Troop[]; own: readonly Troop[]
  /** How many of the soldier himself there are, side by side, how far back they stand, and with how much of their health. */
  n: number; gap: number; back: number; hp: number
  /** He leaves his place, to strike, to charge or to fly on. */
  walks: boolean
  seconds: number
  /** What the enemies' blows are worth. At 0 they do not strike at all. */
  bite: number
  /** Seconds until the trick can be used for the first time. */
  ready: number
  /** How much farther away the camera stands than it would have to, for whatever reaches far beyond the people in it. */
  wide: number
  seed: number
  /** What has to have happened at the end, at least so many times. */
  needs: Partial<Record<Fact, number>>
  /** When he does it and what to look for. */
  says?: Text
}
const troop = (form: Troop['form'], gap: number) => (unit: string, n: number, ahead: number, more: Partial<Troop> = {}): Troop => ({ unit, n, ahead, aside: 0, form, gap, hp: 1, walks: false, ...more })
const row = troop('row', 1.3), file = troop('file', 1.5), heap = troop('heap', .82), trail = troop('trail', 5)
const act = (seconds: number, needs: Act['needs'], foes: readonly Troop[], more: Partial<Act> = {}): Act => ({ foes, own: [], n: 1, gap: 1.35, back: 0, hp: 1, walks: false, seconds, bite: 0, ready: .5, wide: 1, seed: 7, needs, ...more })
/** Somebody who has to walk up to whomever he strikes. */
const near = (seconds: number, needs: Act['needs'], foes: readonly Troop[], more: Partial<Act> = {}) => act(seconds, needs, foes, { walks: true, ...more })
const trick = (says: Text, made: Act): Act => ({ ...made, says })

/** What the book shows of somebody. A trick that looks quite different before it has been drilled to the end has a battle of its own for those ranks. */
export interface Shown { blow: Act; trick: Act; ranks?: Readonly<Partial<Record<number, Act>>> }
export const ACTS: Readonly<Record<string, Shown>> = {
  // ---------------------------------------------------------------- Ring Guard
  trooper: {
    blow: act(5, { hits: 6 }, [heap('stinger', 2, 8)]),
    trick: trick(t('三个以上的敌人挤在一起，他就换榴弹', 'Three or more in one heap, and he switches to grenades'), act(4.5, { tricks: 1, met: 4, thrown: 2 }, [heap('stinger', 6, 9)])),
  },
  aegis: {
    blow: near(4.5, { hits: 2 }, [row('stinger', 2, 2.6)]),
    trick: trick(t('三面光盾扣成一堵墙，尖刺全停在盾上；虫子扑到脚下，墙就把它们弹开', 'Three shields lock into one wall that stops every spine. When the little ones swarm up to it, the wall flings them off'),
      act(6, { blocked: 8, tricks: 1, thrown: 3 }, [row('stinger', 4, 10), row('larva', 7, 7.4, { walks: true, gap: .8 }), row('larva', 6, 8.4, { walks: true, gap: .8 })], { n: 3, gap: 1.5, bite: .5, ready: .9 })),
  },
  sniper: {
    blow: act(8, { hits: 2 }, [heap('stinger', 1, 10.5)]),
    trick: trick(t('一枪穿过前面的盾，连后面那个一起打倒；打倒一个，下一枪马上就响', 'One bullet through the shield and the one behind it as well. After a kill the next shot follows at once'), act(7, { row: 2, felled: 2 }, [file('shellback', 1, 7.5), file('stinger', 3, 9.5, { gap: 1.1, hp: .45 })])),
  },
  hammer: {
    blow: near(5, { hits: 2, thrown: 1 }, [row('stinger', 3, 2.8, { gap: 1 })]),
    trick: trick(t('隔着三米半以上才跳。落地之后，三道冲击波继续往前滚', 'He leaps from three and a half metres on. Once he has landed, three shock waves roll on ahead'), near(4.5, { tricks: 1, thrown: 4 }, [heap('stinger', 8, 9)], { ready: .2 })),
  },
  rocketeer: {
    blow: act(7, { hits: 2 }, [heap('prism', 1, 9.5)]),
    trick: trick(t('四枚一起出膛，各找各的飞机', 'Four leave the tube together, and each looks for a flier of its own'), act(6, { hits: 4, met: 3 }, [row('seraph', 4, 9, { gap: 1.9 })])),
  },
  lynx: {
    blow: act(6, { hits: 3 }, [heap('stinger', 5, 10)]),
    trick: trick(t('对准了就加力冲过去，铲子把人往两边掀', 'Once it is lined up it boosts ahead, and the blade turns people over to both sides'), near(5, { tricks: 1, thrown: 3 }, [heap('stinger', 9, 10)])),
  },
  cannon: {
    blow: act(8, { hits: 3, thrown: 1 }, [heap('stinger', 7, 14)]),
    trick: trick(t('先架炮，再开火。九米以内是死角，远处的人堆一次吃两发', 'First it digs in, then it fires. Nobody within nine metres is hit; a crowd farther off gets two shells at a time'), act(8, { hits: 6, thrown: 4 }, [heap('stinger', 12, 14)])),
  },
  titan: {
    blow: act(5, { hits: 12 }, [heap('stinger', 6, 11)]),
    trick: trick(t('脚边围上三个，它就抬脚；一脚三道震波，一道比一道宽', 'Three around its feet, and it lifts one. Every stomp sends out three quakes, each wider than the last'), act(5, { tricks: 1, thrown: 4 }, [heap('stinger', 7, 4.6, { walks: true }), row('larva', 4, 6.5, { walks: true })], { ready: 1, wide: 1.12 })),
  },
  medic: {
    blow: act(5, { hits: 3 }, [heap('stinger', 1, 8)]),
    trick: trick(t('谁伤得最重先治谁，一次三道光；治好的人还多一层护盾', 'The worst wounds first, three beams at a time, and a shield on top for whoever is mended'), act(6, { healed: 300 }, [], { own: [row('trooper', 3, 4.4, { hp: .3, gap: 1.6 })] })),
  },
  swift: {
    blow: act(5, { hits: 8 }, [heap('stinger', 4, 9)]),
    trick: trick(t('地上有目标就俯冲，八枚火箭挨着落下去', 'Give it something on the ground, and eight rockets come down one after the other'), act(5, { tricks: 1, thrown: 3 }, [heap('stinger', 9, 9)])),
  },
  // ---------------------------------------------------------------- The Swarm
  stinger: {
    blow: act(5, { hits: 3 }, [heap('trooper', 2, 8)]),
    trick: trick(t('中了毒的人走不快；倒下的时候炸开一团毒雾，旁边的人跟着中毒', 'Whoever is poisoned walks slowly, and bursts into a cloud when he falls that slows everybody next to him'), act(7, { felled: 1, cloud: 1 }, [heap('trooper', 5, 7.5, { hp: .32 })], { n: 3 })),
  },
  shellback: {
    blow: near(4.5, { hits: 2 }, [row('trooper', 2, 2.8)]),
    trick: trick(t('三只并排，壳子连成一片；敌人挤上来，尖刺弹出去把他们顶飞', 'Three abreast, and their shells close up. When the enemy crowds in, spikes shoot out and throw everybody off'),
      act(6, { blocked: 8, tricks: 1, thrown: 2 }, [row('trooper', 4, 10), row('dancer', 5, 8, { walks: true, gap: 1 })], { n: 3, gap: 1.6, bite: .3, ready: 1.4 })),
  },
  popper: {
    blow: near(4.5, { burst: 1, met: 2 }, [heap('trooper', 7, 7, { gap: .62 })]),
    trick: trick(t('最后几米直接跳过去，炸完地上还剩一滩酸', 'It jumps the last few metres and leaves a puddle of acid behind'), near(4.5, { burst: 1, met: 5, tricks: 1 }, [heap('trooper', 9, 10.4)], { ready: .2 })),
  },
  rhino: {
    blow: near(5, { hits: 2, thrown: 1 }, [row('trooper', 3, 3.4, { gap: 1.1 })]),
    trick: trick(t('要跑得起来才冲：四米以上的距离，对面至少两个人。冲到头再炸开一圈', 'It needs a run-up: four metres, and at least two people at the other end. The charge ends in a shock wave'), near(5, { tricks: 1, thrown: 5 }, [heap('trooper', 11, 11)], { ready: .2 })),
  },
  mantis: {
    blow: near(4.5, { hits: 4 }, [row('trooper', 2, 2.6)]),
    trick: trick(t('前排的盾它不看，直接落到后面的狙击手身上；得手了马上扑下一个', 'It does not even look at the shields and comes down on the snipers behind them. After a kill it pounces again at once'), near(5.5, { tricks: 1, hits: 2, felled: 1 }, [row('aegis', 3, 4.6, { gap: 1.5 }), row('sniper', 3, 9, { gap: 2 })])),
  },
  bloater: {
    blow: act(6, { hits: 3 }, [heap('trooper', 5, 11)]),
    trick: trick(t('它越怕被人贴身，贴身的人越倒霉：砍破了，酸和人一起飞', 'It is afraid of whoever comes close, and he ought to be afraid of it: cut it open, and acid and people fly alike'), act(5, { burst: 1, thrown: 3 }, [row('hammer', 3, 2.6, { walks: true, gap: 1.3 }), row('trooper', 3, 4.2, { walks: true })], { hp: .5, bite: 1, wide: 1.45 })),
  },
  digger: {
    blow: near(5, { hits: 3 }, [row('trooper', 2, 3)]),
    trick: trick(t('钻下去以后谁也打不着；从后排脚下冒出来，把一圈人顶上天', 'Nobody can touch it below. It comes up under the back row and throws the whole ring into the air'), near(6.5, { tricks: 1, thrown: 3 }, [row('aegis', 3, 5, { gap: 1.5 }), heap('sniper', 4, 11)])),
  },
  stag: {
    blow: near(5, { hits: 3, thrown: 1 }, [heap('trooper', 5, 4)]),
    trick: trick(t('就近叼起一个，当石头扔进后面的人堆', 'It picks up whoever is closest and throws him into the crowd behind like a stone'), near(6, { tricks: 1, thrown: 4 }, [row('trooper', 2, 3.8), heap('trooper', 9, 11)])),
  },
  brood: {
    blow: act(6, { hits: 3 }, [heap('trooper', 4, 9)]),
    trick: trick(t('看见敌人就产卵，八只小虫一窝，倒下时还会炸', 'It lays as soon as it sees an enemy: eight to a nest, and they burst when they fall'), act(8, { tricks: 1, brood: 8, hits: 1 }, [row('trooper', 5, 10)], { bite: .8 })),
  },
  wasp: {
    blow: act(5, { hits: 4 }, [heap('trooper', 2, 6)]),
    trick: trick(t('四针里就有一针蜇得人动弹不得', 'One sting in four leaves somebody unable to move'), act(6, { pinned: 2 }, [row('trooper', 3, 6)], { n: 3, gap: 1.8, seed: 11 })),
  },
  // ---------------------------------------------------------------- Meteor Kin
  slinger: {
    blow: act(5, { hits: 3 }, [heap('trooper', 1, 8)]),
    trick: trick(t('打中一个，再蹦向旁边的，一块石头能串五个', 'It hits one and leaps on to the next: one stone, five enemies'), act(5, { row: 5 }, [trail('trooper', 5, 5, { aside: 1.4 })])),
  },
  slab: {
    blow: near(5, { hits: 2 }, [row('trooper', 2, 2.8)]),
    trick: trick(t('三块岩板扣在一起；人挤上来，地里蹿出石笋把他们顶上天', 'Three slabs lock together. When the enemy crowds in, spikes of rock throw him into the air'),
      act(6, { blocked: 8, tricks: 1, thrown: 3 }, [row('trooper', 4, 10), row('dancer', 5, 8, { walks: true, gap: 1 })], { n: 3, gap: 1.6, bite: .3, ready: 1.4 })),
  },
  splitter: {
    blow: near(5, { hits: 3 }, [row('trooper', 2, 3)]),
    trick: trick(t('打碎一个，蹦出五个小的接着打', 'Break it, and five little ones carry on'), near(6, { split: 5, hits: 2 }, [row('trooper', 4, 6)], { hp: .4, bite: 1.6 })),
  },
  roller: {
    blow: near(5, { hits: 3, thrown: 1 }, [row('trooper', 3, 3, { gap: 1 })]),
    trick: trick(t('蜷起来滚过去，停下时炸开一圈碎石', 'It curls up, rolls through and stops with a ring of flying rubble'), near(5, { tricks: 1, thrown: 5 }, [heap('trooper', 11, 11)], { ready: .2 })),
  },
  ember: {
    blow: act(5, { hits: 6 }, [heap('trooper', 4, 4.6)]),
    trick: trick(t('火浪喷得更远，绕过盾牌；人走了，地还在烧', 'The fire reaches farther and creeps around shields, and the ground burns on when they have gone'), act(5, { met: 5, burnt: 20 }, [row('aegis', 3, 4.8, { gap: 1.4 }), row('trooper', 4, 6.6)])),
  },
  volcano: {
    blow: act(7, { hits: 3, thrown: 1 }, [heap('trooper', 6, 12)]),
    trick: trick(t('一团熔岩落地，再崩出八块小的，铺满一圈', 'One ball of magma comes down and bursts into eight smaller ones all around'), act(7, { met: 8, thrown: 4 }, [heap('trooper', 14, 12, { gap: 1.15 })])),
  },
  thorn: {
    blow: near(5, { hits: 2, thrown: 1 }, [row('trooper', 3, 3.4, { gap: 1 })]),
    trick: trick(t('站着不动就行：谁砍它谁受伤，围上三个就射一圈晶刺', 'All it has to do is stand there. Whoever strikes it is hurt himself, and three around it bring out a ring of spikes'), act(6, { spiked: 4, thrown: 2 }, [row('dancer', 5, 4.5, { walks: true, gap: 1.2 })], { bite: .35, ready: 1.4 })),
  },
  hill: {
    blow: near(5.5, { hits: 3, thrown: 1 }, [heap('trooper', 5, 4.4)]),
    trick: trick(t('脚边围上三个就双拳砸地，一砸三道地裂', 'With three around its feet it brings both fists down: one blow, three quakes'), act(5.5, { tricks: 1, thrown: 4 }, [row('dancer', 3, 2.7, { walks: true }), row('dancer', 2, .3, { walks: true, aside: 2.9, gap: 1.2 }), row('dancer', 2, .3, { walks: true, aside: -2.9, gap: 1.2 })], { ready: .3, wide: 1.12 })),
  },
  raiser: {
    blow: act(5, { hits: 2 }, [heap('trooper', 3, 8)]),
    trick: trick(t('碰上步兵，石柱把人顶飞；碰上战车和巨兽，石柱把它架在半空，轮子够不着地', 'Under people the pillars throw. Under a tank or a giant they lift it off the ground, and it hangs there'), act(6, { caged: 1, pillars: 6 }, [heap('lynx', 1, 9)])),
  },
  comet: {
    blow: act(5, { hits: 2 }, [heap('trooper', 3, 8)]),
    trick: trick(t('飞到哪里，火带就拖到哪里；后面追来的人只能从火里过', 'Wherever it flies it drags a band of fire, and whoever comes after it has to walk through'), near(6.5, { burnt: 30 }, [row('trooper', 3, 17), file('dancer', 6, 10, { walks: true, gap: 1.1 })], { back: 3 })),
  },
  // ---------------------------------------------------------------- The Radiants
  archer: {
    blow: act(5, { hits: 2 }, [heap('stinger', 1, 8)]),
    trick: trick(t('敌人排成一列才好看：一箭穿过四个', 'Best against a file: one arrow goes through four'), act(5, { row: 4 }, [file('stinger', 5, 6.5, { gap: 1.5 })])),
  },
  mirror: {
    blow: near(4.5, { hits: 3 }, [row('trooper', 2, 2.8)]),
    trick: trick(t('三面镜子连成一片，一半的子弹原路飞回去；被围住就放一道强光', 'Three mirrors join up, and half of all bullets fly back where they came from. Crowded in, they answer with a flash'),
      act(6.5, { blocked: 8, returned: 3, tricks: 1 }, [row('trooper', 4, 9), row('saw', 4, 8, { walks: true, gap: 1.6 })], { n: 3, gap: 1.5, bite: .3, ready: 1.8 })),
  },
  monk: {
    blow: act(5, { hits: 2 }, [heap('trooper', 3, 8)]),
    trick: trick(t('光浪过处，敌人往后倒，自己人的伤被抹平。练满了一次推两道', 'Where the wave passes, enemies go over and friends are mended. Fully drilled, he pushes two in a row'), act(5, { tricks: 1, thrown: 4, healed: 60 }, [row('trooper', 6, 5.8, { gap: .8 })], { own: [row('archer', 2, 2.6, { hp: .4, gap: 2 })] })),
  },
  dancer: {
    blow: near(4.5, { hits: 5 }, [row('trooper', 2, 2.8)]),
    trick: trick(t('越过光盾，落在狙击手中间，剑圈一转全震开', 'Over the shields and down among the snipers, where a ring of blades opens'), near(5.5, { tricks: 1, met: 2, thrown: 1 }, [row('aegis', 3, 4.6, { gap: 1.5 }), heap('sniper', 4, 9, { gap: 1 })])),
  },
  discus: {
    blow: act(6, { hits: 2 }, [heap('sunship', 1, 6.5)]),
    trick: trick(t('切过一个再飞向下一个，一轮四个；被切中的人后面更容易受伤', 'Cuts one and flies on to the next, four with one wheel, and whoever is cut is hurt more easily from then on'), act(5.5, { row: 4 }, [trail('trooper', 5, 5, { aside: 1.4, gap: 5.7 })])),
  },
  prism: {
    blow: act(5, { hits: 3 }, [heap('trooper', 2, 9)]),
    trick: trick(t('一道光打中一个，再折七次，间隔五米以内的都跑不掉', 'One ray hits one and is thrown on seven times: nobody within five metres of the last one gets away'), act(5, { row: 7 }, [heap('trooper', 9, 9.5, { gap: 1.25 })])),
  },
  beacon: {
    blow: act(6, { hits: 2 }, [heap('crane', 1, 11)]),
    trick: trick(t('敌人一露面就撑起光穹，外面的子弹进不来，里面的人照样往外打', 'As soon as an enemy shows up it raises a dome. Bullets stay outside, and everybody inside shoots on'), act(6.5, { tricks: 1, kept: 60 }, [row('trooper', 6, 12.5)], { own: [row('archer', 4, 2.6, { gap: 1.5 })], bite: 1, wide: 1.15 })),
  },
  kindler: {
    blow: act(5, { hits: 3 }, [heap('trooper', 1, 8)]),
    trick: trick(t('战友刚倒下，她把灯一举，一次三个又站起来', 'They have hardly fallen when she raises her lamp, and three at a time stand up again'), act(7, { raised: 3 }, [row('trooper', 6, 11)], { own: [row('archer', 4, 4, { gap: 1.5, hp: .06 })], bite: 2.5, ready: 2.1 })),
  },
  seraph: {
    blow: act(5, { hits: 6 }, [heap('trooper', 3, 8)]),
    trick: trick(t('地上有人就俯冲，十片光羽挨着炸开', 'Somebody on the ground, and ten feathers burst one after the other'), act(5, { tricks: 1, thrown: 3 }, [heap('trooper', 10, 8.5)])),
  },
  sunship: {
    blow: act(6, { hits: 3 }, [row('trooper', 6, 9, { gap: 1 })]),
    trick: trick(t('光从头顶犁过去，盾牌挡不住；一次两道，犁过的地还在烧', 'The light comes from above, where no shield is. Two furrows at a time, and they burn on'), act(7, { met: 5, burnt: 30 }, [row('aegis', 4, 7.6, { gap: 1.5 }), row('trooper', 7, 9.6, { gap: 1.1 })])),
  },
  // ---------------------------------------------------------------- Dark Machines
  nailer: {
    blow: act(5, { hits: 5 }, [heap('trooper', 2, 8)]),
    trick: trick(t('七枚钉子里有一枚带磁锁，中了就动不了', 'One nail in seven locks onto the ground, and whoever it hits stands still'), act(6, { pinned: 3 }, [row('trooper', 4, 8.5)], { n: 3, seed: 16 })),
  },
  magnet: {
    blow: near(4.5, { hits: 2 }, [row('trooper', 2, 2.8)]),
    trick: trick(t('磁场咬成一堵墙，子弹全吸在上面；被围住就反转磁极，把人弹飞', 'Fields that lock into a wall catch every bullet. Crowded in, they flip their poles and fling everybody off'),
      act(6, { blocked: 8, tricks: 1, thrown: 3 }, [row('trooper', 4, 10), row('dancer', 5, 8, { walks: true, gap: 1 })], { n: 3, gap: 1.5, bite: .3, ready: 1.4 })),
  },
  shade: {
    blow: near(4.5, { hits: 4 }, [row('trooper', 2, 2.8)]),
    trick: trick(t('隐着身走到跟前，第一刀顶平时三刀多；得手立刻又不见', 'It walks up unseen, and the first cut is worth more than three. After a kill it is gone again'), near(6, { tricks: 1, felled: 2 }, [row('sniper', 3, 8.5, { gap: 1.8 })])),
  },
  saw: {
    blow: near(4.5, { hits: 6 }, [row('trooper', 3, 3, { gap: 1 })]),
    trick: trick(t('隔着四米起步，一路切过去，停下时原地急转，把人甩开', 'It starts from four metres off, cuts straight through and ends in a spin that throws people around'), near(5, { tricks: 1, met: 5, thrown: 4 }, [heap('trooper', 11, 11)], { ready: .2 })),
  },
  grappler: {
    blow: near(5, { hits: 3 }, [row('trooper', 2, 3)]),
    trick: trick(t('飞机先抓，一钩子从天上拽到脚边；轻型战车也拖得过来', 'Fliers first: one hook, and it comes down out of the sky. A light tank gets dragged over as well'), near(5.5, { tricks: 2, met: 2 }, [heap('swift', 1, 10, { aside: -1.2 }), heap('lynx', 1, 9.5, { aside: 1.6 })], { n: 2, gap: 2 })),
    ranks: { 0: near(5.5, { tricks: 1, thrown: 1 }, [heap('trooper', 1, 9.5)]), 1: near(5.5, { tricks: 1, thrown: 1 }, [heap('trooper', 1, 12)]), 2: near(5.5, { tricks: 1, thrown: 1 }, [heap('rhino', 1, 9.5)]) },
  },
  gravity: {
    blow: act(6, { hits: 3 }, [heap('trooper', 4, 10)]),
    trick: trick(t('五个人挤在一起才值得打。黑洞把人拖成一团，再一下炸开', 'It takes five in one heap to be worth it. The hole drags them together, then bursts'), act(6, { tricks: 1, hole: 1, thrown: 4 }, [heap('trooper', 12, 11, { gap: 1.1 })])),
  },
  hacker: {
    blow: act(5, { hits: 3 }, [heap('trooper', 1, 8)]),
    trick: trick(t('专挑最贵的骗。钩子要连上一秒，中途挨打就断；连上了，战车掉头打自己人', 'It goes for the dearest one. The hook needs a second, and a hit breaks the line; once it holds, the tank turns on its own'), act(8, { tricks: 1, turned: 1 }, [heap('lynx', 1, 8.5), row('trooper', 4, 12, { gap: 1.6 })])),
  },
  crane: {
    blow: near(5, { hits: 3, thrown: 1 }, [heap('trooper', 5, 4)]),
    trick: trick(t('夹起一个举过头顶，再砸进后面的人堆', 'It lifts one over its head and flings him into the crowd behind'), near(6, { tricks: 1, thrown: 4 }, [row('trooper', 2, 3.8), heap('trooper', 9, 11)])),
  },
  stasis: {
    blow: act(5, { hits: 3 }, [heap('trooper', 2, 9)]),
    trick: trick(t('一次定住一整队，跑到一半也得停在那里', 'It holds a whole squad at once, in the middle of a stride if need be'), act(6, { tricks: 1, frozen: 6 }, [heap('dancer', 8, 11, { walks: true, gap: 1.05 })], { ready: .7 })),
  },
  dart: {
    blow: act(5, { hits: 4 }, [heap('trooper', 2, 8)]),
    trick: trick(t('被打下来的那一刻，它挑一个人撞过去', 'The moment it is shot down it picks somebody and dives at him'), act(5, { burst: 1, met: 3 }, [heap('trooper', 8, 5.2)], { hp: .5, bite: 1.5, wide: 1.25 })),
    // Without a drill it falls where it is hit, so somebody has to stand there: people with hammers, who cannot reach it before.
    ranks: { 0: act(5, { burst: 1, met: 2 }, [row('hammer', 3, -1.7, { gap: 1 }), heap('trooper', 8, 5.2)], { hp: .5, bite: 1.5, wide: 1.25 }) },
  },
}
/** What is played for somebody at a rank of his drill. */
export const actOf = (unit: string, how: 'blow' | 'trick', rank: number): Act => how === 'trick' && ACTS[unit].ranks?.[rank] || ACTS[unit][how]
