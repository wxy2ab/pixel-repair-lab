// Wild companions have independent ranks and attacks. The base species only
// supplies the movement rules, terrain affinity and defensive formation.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const text = (zh, en) => ({ zh, en })
  const melee = (zh, en, damage, strikes, school) =>
    ({ name: text(zh, en), range: 'melee', school, reach: 1, damage, strikes })
  const ranged = (zh, en, damage, strikes, reach, school) =>
    ({ name: text(zh, en), range: 'ranged', school, reach, damage, strikes, magic: school !== 'bow' })
  const rank = (zh, en, hp, mp, attacks, heal = 0, evade = 0) =>
    ({ name: text(zh, en), hp, mp, attacks, heal, evade })

  function species(base, colors, lore, ...ranks) {
    ranks.forEach((r, branch) => {
      const template = M.stats({ type: base, side: 0, branch })
      Object.assign(r, {
        xp: 12, cost: 0, role: template.role, terrain: template.terrain,
        mobility: { ...template.mobility }, reach: Math.max(...r.attacks.map(a => a.reach)),
      })
    })
    return { name: ranks[0].name, base, colors, lore, ranks }
  }

  M.creatures = {
    briarhart: species('stag', ['#24524a', '#70b56c', '#f6d88d'],
      text('鹿角上常挂着一滴清露。它会停在伤者身边，低头让清露落下。',
        'A drop of dew clings to its antlers. It bows beside the wounded to let the drop fall.'),
      rank('荆冠鹿', 'Briarhart', 32, 7, [melee('挑枝', 'Antler sweep', 7, 3, 'rider')], 4),
      rank('甘霖灵鹿', 'Raincaller Hart', 41, 7, [
        ranged('雨珠', 'Raindrops', 7, 3, 2, 'mend'), melee('挑枝', 'Antler sweep', 8, 3, 'rider'),
      ], 9),
      rank('踏棘鹿王', 'Thornstrider', 47, 9, [
        melee('踏棘', 'Briar rush', 13, 3, 'rider'), ranged('飞棘', 'Thorn spray', 6, 3, 2, 'bow'),
      ], 4)),

    slagboar: species('ironwall', ['#412c39', '#c05532', '#ffbf5f'],
      text('它在温热的矿渣里打滚。当山石滚落，它总把最厚的一侧护甲朝向山坡。',
        'It wallows in warm slag. When rocks fall, it turns its thickest plates uphill to shelter the herd.'),
      rank('熔甲豚', 'Cinderboar', 48, 4, [melee('獠牙冲顶', 'Tusk charge', 11, 2, 'armor')]),
      rank('磐炉巨豚', 'Kilnback', 68, 4, [
        melee('裂岩顶撞', 'Rock splitter', 16, 2, 'armor'), ranged('余烬', 'Ember breath', 5, 3, 2, 'spell'),
      ]),
      rank('赤鬃先锋', 'Firemane', 51, 6, [melee('奔突', 'Stampede', 10, 4, 'line')])),

    mistlynx: species('groveblade', ['#343258', '#898cd1', '#d6edff'],
      text('它会把雾气压进脚印。等猎物听见第一声脚步，护甲上的搭扣早已松脱。',
        'It presses mist into each paw print. By the first audible footfall, its prey’s buckles are already loose.'),
      rank('雾爪猞猁', 'Mist Lynx', 27, 8, [melee('潜爪', 'Silent paw', 6, 4, 'blade')], 0, 4),
      rank('守林猞猁', 'Glade Sentinel', 43, 7, [melee('锁喉', 'Pounce', 10, 3, 'blade')], 0, 5),
      rank('隐月猎手', 'Moonstalker', 36, 9, [melee('追影', 'Shadow chase', 8, 5, 'blade')], 0, 7)),

    tidewyrm: species('tidelance', ['#164461', '#23afba', '#bbf7e2'],
      text('它能循着水面微小的波纹追踪行人。被它盯上的脚印会短暂泛出银光。',
        'It tracks travelers by the smallest ripples. The footprints it finds briefly shine silver.'),
      rank('澜鳞蛟', 'Tide Wyrm', 35, 6, [
        ranged('水箭', 'Water dart', 7, 3, 2, 'bow'), melee('摆尾', 'Tail sweep', 8, 2, 'line'),
      ]),
      rank('礁门苍蛟', 'Reef Warden', 49, 6, [
        melee('碎礁', 'Reef breaker', 10, 3, 'line'), ranged('潮涡', 'Undertow', 9, 3, 2, 'spell'),
      ]),
      rank('逐浪长蛟', 'Wavechaser', 41, 8, [
        ranged('浪花连珠', 'Spray volley', 8, 4, 3, 'bow'), melee('摆尾', 'Tail sweep', 10, 2, 'rider'),
      ], 4)),

    glowmoth: species('sunwing', ['#593c85', '#cb79c8', '#ffedb4'],
      text('翅上的鳞粉为迷途者照路。它若猛地振翅，那些光点便会扰乱追兵的视线。',
        'Glowing scales guide lost travelers. A sharp beat of its wings scatters the light to confuse pursuers.'),
      rank('琉光蛾', 'Prism Moth', 22, 7, [ranged('星屑', 'Stardust', 5, 3, 2, 'mend')], 5),
      rank('月灯灵蛾', 'Moon Lantern', 34, 7, [ranged('月华', 'Moonbeam', 7, 3, 2, 'mend')], 10),
      rank('幻彩蝶影', 'Mirage Moth', 32, 9, [
        ranged('虹光', 'Rainbow flash', 9, 3, 2, 'spell'), melee('振翅', 'Wingbeat', 7, 3, 'wing'),
      ], 4)),

    stormrook: species('tempest', ['#252d52', '#396cad', '#ffe361'],
      text('它总在第一声雷鸣前起飞。同行者只要看它侧头的方向，就知道下一道闪电落在哪里。',
        'It takes flight before the first thunderclap. Allies watch the tilt of its head to see where lightning will strike.'),
      rank('雷羽鸦', 'Storm Rook', 26, 8, [
        ranged('引电', 'Static arc', 10, 2, 3, 'spell'), melee('啄击', 'Peck', 4, 2, 'blade'),
      ]),
      rank('轰雷玄鸦', 'Thunderclap Rook', 34, 8, [ranged('落雷', 'Thunderbolt', 12, 3, 3, 'spell')]),
      rank('巡云灵鸦', 'Skywatch Rook', 40, 9, [
        ranged('连环电光', 'Chain lightning', 7, 4, 3, 'spell'), melee('俯击', 'Dive', 8, 3, 'wing'),
      ])),
  }
  for (const type of Object.keys(M.creatures)) {
    if (!M.unitTypes.includes(type)) M.unitTypes.push(type)
  }
  M.registerCreatureSkills?.()
})()
