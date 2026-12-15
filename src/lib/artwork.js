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
const landscapes = [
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
const routines = ['厨房', '米饭山', '洗漱间', '牙齿小镇']
function sceneSheet(labels, src, columns) {
  const sheet = { src, columns, rows: labels.length / columns }
  return labels.map((name, index) => ({ name, sheet, index }))
}
export const backgrounds = [
  ...sceneSheet(landscapes, '/landscapes.webp', 3),
  ...sceneSheet(routines, '/routines.webp', 2),
]
export const scenes = backgrounds.map((background) => background.name)
export const props = ['无', '风筝', '纸船', '气球', '苹果', '星光', '雨伞', '嫩芽', '饭碗', '牙刷']
