// Saved stories use these array indices. Append new artwork without reordering existing entries.
const friends = { src: '/friends.webp', columns: 4, rows: 3 }
const duckling = { src: '/duckling.webp', columns: 2, rows: 2 }
export const characters = [
  { name: '小兔', nickname: '团团', sheet: friends, row: 0 },
  { name: '小熊', nickname: '果果', sheet: friends, row: 1 },
  { name: '小狐狸', nickname: '阿橙', sheet: friends, row: 2 },
  { name: '小鸭子', nickname: '嘎嘎', sheet: duckling, row: 0 },
]
export const names = characters.map((character) => character.name)
export const poses = ['出发', '好奇', '欢呼', '休息']
export const scenes = [
  '家门口',
  '森林',
  '小桥',
  '彩虹花田',
  '雨天',
  '海边',
  '客厅',
  '蘑菇园',
  '夕阳',
  '萤火虫森林',
  '月夜',
  '卧室',
]
export const props = ['无', '风筝', '纸船', '气球', '苹果', '星光', '雨伞', '嫩芽']
