// The five guided battles. Each step says one thing, lights up what to press and moves on by itself once it is done.
import type { Battle } from './engine'
import type { Side, Text } from './types'

export interface LessonStep {
  text: Text
  /** What glows: 'card:<building>', 'ruin', 'auto', 'hand', 'upgrade', 'demolish', 'research:<id>', 'skills', 'aid:<id>', 'tug', 'points'. */
  mark?: string
  /** The building whose panel holds the marked button. */
  at?: string
  /** The armies wait until this step is done. */
  hold?: boolean
  /** Goes on with a button instead of an action. */
  read?: boolean
  done?: (battle: Battle, side: Side) => boolean
}
const has = (id: string) => (battle: Battle, side: Side) => battle.slots[side].some(s => s.struct?.def?.id === id)
const find = (battle: Battle, side: Side, id: string) => battle.structs.find(s => s.side === side && s.def?.id === id)
const t = (zh: string, en: string): Text => ({ zh, en })

export const LESSON_STEPS: Readonly<Record<number, readonly LessonStep[]>> = {
  1: [
    { hold: true, mark: 'card:talons', done: has('talons'),
      text: t('选空地建龙爪兵营，剑士会自动出发。', 'Choose an open site and build Claw barracks. Swordsmen march out automatically.') },
    { hold: true, mark: 'card:galers', done: has('galers'),
      text: t('再建一座「风弩营」。风弩手躲在爪兵身后放箭，还能射下飞行单位。', 'Now build a Gale range. Archers shoot from behind the troopers and bring down fliers.') },
    { read: true, mark: 'tug',
      text: t('盾兵列阵，弩手齐射，骑兵从两翼包抄。点选士兵可以查看整队。', 'Shields hold the line, archers fire volleys and riders flank. Tap a soldier to inspect the formation.') },
    { mark: 'upgrade', at: 'talons', done: (battle, side) => battle.slots[side].some(s => (s.struct?.level ?? 0) > 1),
      text: t('击败敌人和打掉建筑都有龙晶。攒够以后点开兵营升级，出兵会更快。', 'Kills and razed buildings pay crystals. Once you can afford it, open a camp and upgrade it to send troops faster.') },
    { text: t('撞开城门，涌向赤方核心。攻下它就赢了！', 'Break the gate and flood the red core. Take it and you win!') },
  ],
  2: [
    { hold: true, mark: 'auto', done: (battle, side) => !battle.sides[side].auto,
      text: t('建筑会慢慢磨损，也会被敌人打坏。先关掉自动维修，学着自己动手。', 'Buildings wear down and enemies break them. Switch automatic repair off and try it by hand.') },
    { hold: true, mark: 'hand', at: 'talons', done: (battle, side) => { const s = find(battle, side, 'talons'); return !s || s.hp > s.max * .6 },
      text: t('耐久越低，出兵越慢。点开冒烟的龙爪兵营，敲一锤修上一大截。', 'Worn camps send troops more slowly. Open the smoking barracks and give it a good hammering.') },
    { hold: true, mark: 'auto', done: (battle, side) => battle.sides[side].auto,
      text: t('手动修便宜两成，可是要自己盯着。现在把自动维修打开。', 'Repairing by hand costs a fifth less but needs your eyes on it. Switch automatic repair back on.') },
    { hold: true, mark: 'card:rams', done: has('rams'),
      text: t('耐久归零的建筑会变成废墟，什么也干不了。在那堆废墟上重新建一座「攻城坊」。', 'At zero durability a building becomes a useless ruin. Put a Siege yard on top of that rubble.') },
    { text: t('破城车不理会士兵，直奔城门和建筑。护着它们，攻下赤方核心。', 'Rams ignore soldiers and roll straight for gates and buildings. Cover them and take the red core.') },
  ],
  3: [
    { hold: true, mark: 'card:flames', done: has('flames'),
      text: t('这一关你守城。在靠近城门的空地建一座「焰喉炮台」，它射程短、射速快。', 'This time you hold the city. Build a Flamethroat tower near the gate. It is short-ranged but fast.') },
    { hold: true, mark: 'card:drakes', done: has('drakes'),
      text: t('再建「赤焰飞龙巢」。飞龙会越过城墙，轰炸敌人最密的地方。', 'Add a Fire drake nest. Drakes fly over the wall and bomb the thickest crowd.') },
    { read: true,
      text: t('龙和炮各有目标：有的打军队，有的专毁出兵建筑，有的专打攻击建筑。建造卡上都写着。', 'Every dragon has its prey: some hunt troops, some raze camps, some hit attack buildings. The build cards say which.') },
    { mark: 'card:wardens', done: has('wardens'),
      text: t('光守不攻赢不了。攒够龙晶，建一座「赤卫营」派兵反攻。', 'Defence alone does not win. Save up for a Warden hall and strike back.') },
    { text: t('顶住蓝军，把战线推过去，攻下蓝方核心。', 'Hold the blue army, push the line back and take the blue core.') },
  ],
  4: [
    { hold: true, mark: 'card:furnace', done: has('furnace'),
      text: t('锻炉不出兵，它让全军变强。先建一座「赤铁锻炉」。', 'A forge sends no troops, it makes all of them stronger. Build a Redsteel forge.') },
    { hold: true, mark: 'research:blade1', at: 'furnace', done: (battle, side) => battle.sides[side].done.has('blade1') || !!find(battle, side, 'furnace')?.queue.length,
      text: t('点开锻炉，研发「炽刃 I」，全军伤害提高 15%。', 'Open the forge and research Searing blade I for 15% more damage.') },
    { mark: 'card:gunners', done: has('gunners'),
      text: t('研发需要一点时间，出兵不能停。趁现在再建一座「火弩楼」。', 'Research takes a moment and the camps must not rest. Add a Fire range meanwhile.') },
    { done: (battle, side) => battle.sides[side].done.has('blade1'),
      text: t('等炽刃 I 研发完成。点锻炉查看研发进度。', 'Wait for Searing blade I. Select the forge to check progress.') },
    { hold: true, mark: 'demolish', at: 'furnace', done: (battle, side) => !find(battle, side, 'furnace'),
      text: t('研发完成就永久有效。空地有限，把锻炉拆掉，效果还在，还能退回一些龙晶。', 'Finished research lasts for good. Sites are scarce, so pull the forge down: you keep the effect and get some crystals back.') },
    { mark: 'card:pyre', done: has('pyre'),
      text: t('在空出来的地方建「炎魂祭坛」，它负责研发主动技能。', 'Put a Pyre altar in its place. It researches active skills.') },
    { mark: 'research:firestorm', at: 'pyre', done: (battle, side) => battle.sides[side].skills.length > 0,
      text: t('在祭坛研发「焚城火雨」。', 'Research Firestorm at the altar.') },
    { mark: 'skills', done: (battle, side) => battle.sides[side].stats.skills > 0,
      text: t('点下方的技能，再点敌人最密的地方。', 'Press the skill below, then the thickest crowd of enemies.') },
    { text: t('空地别闲着，多建几座兵营。兵、龙和技能配合起来，攻下蓝方核心。', 'Leave no site empty and add more camps. Combine troops, dragons and skills to take the blue core.') },
  ],
  5: [
    { hold: true, mark: 'card:talons', done: (battle, side) => battle.slots[side].some(s => s.struct?.def?.kind === 'camp'),
      text: t('先把兵营立起来。', 'Set up a camp first.') },
    { hold: true, mark: 'aid:wolfpack', done: (battle, side) => battle.sides[side].stats.aids > 0,
      text: t('战略召唤不花龙晶，只花战略点数。叫一队苍狼骑来。', 'Summons cost no crystals, only strategy points. Call in the wolf riders.') },
    { read: true, mark: 'points',
      text: t('点数用一点少一点，花光了这一局就不能再召唤，每种召唤还有冷却。军略帐能研发出几点，也有上限。', 'Points never come back. Spend them all and there are no more summons this battle, and each one needs time to recharge. The War council can research a few extra.') },
    { mark: 'upgrade', at: 'core', done: (battle, side) => battle.sides[side].core.level > 1,
      text: t('升级核心：龙晶产出更高，回复一部分耐久，还能解锁更强的建筑。', 'Upgrade the core for more crystals, some durability back and stronger buildings.') },
    { read: true, mark: 'aid:aegis',
      text: t('苍穹圣盾让全军无敌 6 秒，封营令让敌方 10 秒不能出兵。留到决战的关头。', 'Sky aegis makes everyone invincible for 6 seconds and Camp blockade halts enemy camps for 10. Save them for the decisive moment.') },
    { text: t('几种兵搭配着出，不容易被克制。看准时机召唤，攻下赤方核心。', 'Mixed troops are hard to counter. Pick your moment to call for help and take the red core.') },
  ],
}
/** Sets the scene a lesson talks about. */
export function prepareLesson(n: number, battle: Battle) {
  // Vanguard files are already on the march when the commander takes over.
  if (n === 1) for (const lane of [0,1]) {
    const z=lane?34:12, outside=lane?1:-1
    // The two banks stage matching fronts. Lances form chevrons, shield
    // companies hold the centre and crossbow files occupy the second line.
    battle.deploy('wolf',0,lane?32:30,z+outside*(lane?.75:2.5),5,lane,3,0,outside)
    battle.deploy('wolf',0,30,z-outside*2.5,5,lane,3,0,-outside)
    battle.deploy('talon',0,26.7,z,10,lane,1,0,outside)
    battle.deploy('galer',0,23.7,z,10,lane,1,0,outside)
    battle.deploy('warden',1,49,z,15,lane,1,0,outside)
    battle.deploy('gunner',1,53,z,10,lane,1,0,outside)
    battle.deploy('boar',1,lane?53:50,lane?38.75:7,5,lane,2,0,outside)
    for (const side of [0,1] as const) battle.sides[side].stats.made+=30
  }
  if (n !== 2) return
  const [talons, galers] = battle.slots[0].map(s => s.struct)
  if (talons) talons.hp = talons.max * .3
  if (galers) galers.hp = galers.max * .74
  const spare = battle.slots[0].find(s => !s.struct)
  if (spare) spare.ruin = true
}
