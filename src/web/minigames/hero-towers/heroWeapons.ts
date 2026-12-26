// What the weapons of the dressed heroes are called, by hero and dress.
import type { FounderId } from './hero'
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
