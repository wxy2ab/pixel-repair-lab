// Legal opening orders shared by the paired trials and the hard campaign
// checks. Chapter numbers are one-based. Coordinates are engine coordinates.
const move = (id,x,y) => ({kind:'move',id,x,y})
const equip = (id,item) => ({kind:'equip',id,item})
export const openings = {
  1: [move(3,4,2),move(2,6,6),equip(3,'prism'),move(2,8,6)],
  2: [move(2,5,6),equip(2,'cloak'),move(2,4,6),move(3,9,6),equip(5,'bell'),move(3,10,6),
    move(4,5,5),move(6,9,5)],
  3: [move(3,6,4),equip(6,'prism'),move(6,9,4),move(4,9,9),move(2,7,7)],
  4: [move(4,6,8),equip(2,'cloak'),move(2,6,9),move(3,7,5)],
  5: [move(7,8,12),equip(3,'prism'),move(4,15,12),{kind:'travel',id:4},
    move(5,5,12),{kind:'travel',id:5}],
  6: [move(2,7,6),move(2,10,3),move(3,8,13),move(6,10,13),move(5,8,4),equip(5,'bell')],
  7: [move(2,6,7),equip(4,'prism')],
  9: [{kind:'economy',op:'build',type:'market'},move(5,29,9),equip(5,'boots'),
    move(3,26,4),move(2,24,5),move(8,28,6),move(6,22,5),move(6,21,5),equip(6,'cloak')],
  11: [move(2,9,11),move(2,8,9),move(3,26,11),move(3,25,12),move(3,27,12),
    {kind:'use',id:3,item:'elixir'},move(3,29,9),equip(3,'bell'),
    move(5,19,8),move(4,17,9),move(6,21,8),equip(6,'prism')],
}
