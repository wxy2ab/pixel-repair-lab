import { tx } from './types'

/** Swatches are the body, shadow and bright edge of the same effect used in the hall and on the field. */
const style = (zh: string, en: string, body: string, shade: string, edge: string) =>
  ({ name: tx(zh, en), colors: [body, shade, edge] as const })

export const KILLS = [
  style('赤金破空', 'Gilded Slash', '#ff842a', '#ad2224', '#fff1a4'),
  style('霜晶碎裂', 'Shattered Ice', '#57daff', '#1968b6', '#efffff'),
  style('紫电惊雷', 'Violet Thunder', '#bd79ff', '#55269c', '#fff8fc'),
  style('碧叶纷飞', 'Jade Leaves', '#8de341', '#12775a', '#f2ff9d'),
  style('幽魂归月', 'Moonbound Soul', '#49ffe2', '#195179', '#ddfffe'),
  style('星河坠落', 'Starfall', '#80acff', '#5135bf', '#fff3c3'),
  style('焰羽新生', 'Phoenix Rising', '#ff4b40', '#9e1647', '#ffdf62'),
  style('龙息冲天', 'Drakefire', '#ffc02c', '#d63817', '#ffffbe'),
  style('深渊之眼', 'Eye of the Abyss', '#cb5cf9', '#37145e', '#fce0ff'),
  style('十字裁决', 'Divine Verdict', '#ffda66', '#ca7720', '#fffde5'),
  style('千刃齐飞', 'Storm of Blades', '#69adf9', '#244477', '#e8ffff'),
  style('繁花落尽', 'Cherry Blossom', '#ff86bf', '#ad2c66', '#fff0ca'),
  style('潮汐回响', 'Echoing Tide', '#21cbf3', '#2144b1', '#dcfff7'),
  style('双月交锋', 'Dueling Moons', '#ff598e', '#763ac1', '#fff8bd'),
  style('熔岩喷发', 'Molten Earth', '#fb4617', '#7e231a', '#ffde46'),
  style('金冠礼炮', 'Royal Salute', '#ffbf2c', '#cc5426', '#fffcd6'),
]

export const AURAS = [
  style('风车印记', 'Windmill', '#ffbf40', '#a75025', '#fff5b5'),
  style('北辰星芒', 'North Star', '#78a8ff', '#3a40a9', '#fffbe0'),
  style('青藤之环', 'Ivy Wreath', '#86e34c', '#0e7458', '#f5ffbc'),
  style('冰晶雪轮', 'Snow Crystal', '#5fdcff', '#1464ac', '#f3ffff'),
  style('烈日王冠', 'Solar Crown', '#ffa118', '#cc3c15', '#fff99f'),
  style('潮汐罗盘', 'Tide Compass', '#38ddce', '#144e92', '#e9fcff'),
  style('月影双弧', 'Twin Crescents', '#a18cff', '#472987', '#efedff'),
  style('齿轮工坊', 'Clockwork', '#ee9752', '#8a3530', '#ffeb99'),
  style('金色麦穗', 'Golden Harvest', '#efc130', '#9d5c16', '#ffffce'),
  style('六芒法阵', 'Arcane Seal', '#e076ff', '#7733ae', '#ffebfb'),
  style('莲华灯盏', 'Lotus Lantern', '#ff8bab', '#b82960', '#ffe597'),
  style('龙鳞守护', 'Dragonscale', '#38ddb2', '#0e6078', '#fcf1a1'),
]
