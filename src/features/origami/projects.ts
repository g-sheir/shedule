import { applyFold, type Point, type Fold, type Layer } from './fold.ts'

export type Project = {
  id: 'puppy' | 'flower' | 'house' | 'heart'
  name: string
  minutes: number
  material: string
  colors: [string, string]
  paper: Point[]
  steps: { title: string; child: string; parent: string; fold?: Fold }[]
}
const diamond: Point[] = [
  [0, -100],
  [100, 0],
  [0, 100],
  [-100, 0],
]
const square: Point[] = [
  [-72, -72],
  [72, -72],
  [72, 72],
  [-72, 72],
]
const mark: Fold = { from: [-100, 0], to: [100, 0], reopen: true }

export const projects: Project[] = [
  {
    id: 'puppy',
    name: '垂耳小狗',
    minutes: 5,
    material: '正方形纸、彩笔',
    colors: ['#e89b4b', '#ffda8c'],
    paper: diamond,
    steps: [
      {
        title: '角碰角，折出三角形',
        child: '把纸摆成菱形。拿起上面的尖角，和最下面的尖角碰一碰，压平。',
        parent: '扶住下角，让孩子从中间往两边抹平折痕。',
        fold: { from: [0, -100], to: [0, 100] },
      },
      {
        title: '折下左耳朵',
        child: '把左边的尖角斜着往下折，让耳朵尖露在脸的外边。',
        parent: '按住长边靠左的地方，留出中间的额头。',
        fold: { from: [-100, 0], to: [-65, 55] },
      },
      {
        title: '再折右耳朵',
        child: '把右角也向下折。看一看，两只耳朵一样长吗？',
        parent: '请孩子对照左耳。耳朵一高一低也很可爱。',
        fold: { from: [100, 0], to: [65, 55] },
      },
      {
        title: '把小下巴折起来',
        child: '捏住最下面的两层纸，一起向上折一小段。',
        parent: '把脸按平，帮孩子捏紧比较厚的纸尖。',
        fold: { from: [0, 100], to: [0, 62] },
      },
      {
        title: '给小狗画表情',
        child: '画两只眼睛，在折起的尖角上画鼻子，再加一张笑脸。',
        parent: '和孩子给小狗起个名字，学一学它打招呼的声音。',
      },
    ],
  },
  {
    id: 'flower',
    name: '郁金香',
    minutes: 6,
    material: '正方形纸、画纸、彩笔',
    colors: ['#ef7280', '#ffadb1'],
    paper: diamond,
    steps: [
      {
        title: '把花苞折起来',
        child: '纸摆成菱形，下角往上折到顶角，变成一座小山。',
        parent: '请孩子对齐两个尖角，帮忙固定底边。',
        fold: { from: [0, 100], to: [0, -100] },
      },
      {
        title: '找到花心',
        child: '左角碰一下右角，轻轻压出中线，再打开到三角形。',
        parent: '指一指底边中点，接下来两个花瓣都从这里折。',
        fold: mark,
      },
      {
        title: '左花瓣向上',
        child: '一只手按住底边中点。把左角向上折，停在顶角左边，留一点空隙。',
        parent: '让左边花尖比中间的花尖稍低一点。',
        fold: { from: [-100, 0], to: [-28, -96] },
      },
      {
        title: '右花瓣也开了',
        child: '按住同一个中点，把右角斜着向上折，和左边一样高。',
        parent: '一起数数，能找到三个花尖吗？',
        fold: { from: [100, 0], to: [28, -96] },
      },
      {
        title: '种进小花园',
        child: '把花放在画纸上，在下方画一条长长的花茎和两片绿叶。',
        parent: '帮忙按住纸花。可以再折几朵，一起布置小花园。',
      },
    ],
  },
  {
    id: 'house',
    name: '彩色小屋',
    minutes: 5,
    material: '正方形纸、彩笔',
    colors: ['#91d6c2', '#3c9c87'],
    paper: square,
    steps: [
      {
        title: '找到屋顶的中点',
        child: '把纸方方正正放好。左边对齐右边，压出一条折痕，再展开。',
        parent: '让孩子找到竖直的中线，用手指沿着它走一遍。',
        fold: { from: [-72, -72], to: [72, -72], reopen: true },
      },
      {
        title: '折左边的屋顶',
        child: '把左上角往中间折，让上面这条边刚好贴住中线。',
        parent: '扶住上边的中点，让孩子压出屋顶的斜边。',
        fold: { from: [-72, -72], to: [0, 0] },
      },
      {
        title: '合上右边的屋顶',
        child: '右上角也折到中间，让两边的尖角在中线上碰面。',
        parent: '看看屋顶有没有小缝，轻轻调一调再压平。',
        fold: { from: [72, -72], to: [0, 0] },
      },
      {
        title: '折一条小台阶',
        child: '把下面的边往上折一小段，压出一条平平的台阶。',
        parent: '帮孩子检查两端是不是一样高。',
        fold: { from: [-72, 72], to: [-72, 44] },
      },
      {
        title: '谁住在小屋里',
        child: '在屋顶下面画一扇门和两扇窗，再画上小小的门把手。',
        parent: '轮流敲敲纸门，让孩子猜一猜谁会来做客。',
      },
    ],
  },
  {
    id: 'heart',
    name: '爱心',
    minutes: 9,
    material: '正方形纸',
    colors: ['#fa939c', '#ed566e'],
    paper: diamond,
    steps: [
      {
        title: '留下一条竖线',
        child: '把纸摆成菱形。左角和右角对折，压平后展开。',
        parent: '对折时扶住纸尖，记得打开回菱形。',
        fold: mark,
      },
      {
        title: '再留一条横线',
        child: '上角和下角对折，再打开。两条折痕交叉的地方就是中心。',
        parent: '让孩子点一点十字中心。',
        fold: { from: [0, -100], to: [0, 100], reopen: true },
      },
      {
        title: '上角点中心',
        child: '拿起最上面的角，折到十字中心。这次不用打开。',
        parent: '帮孩子按住中心的小尖角。',
        fold: { from: [0, -100], to: [0, 0] },
      },
      {
        title: '下角去找上边',
        child: '把最下面的尖角往上折，一直碰到最上边的中点。',
        parent: '上面的折痕现在是一条平边，注意别折到纸的正中心。',
        fold: { from: [0, 100], to: [0, -50] },
      },
      {
        title: '折起左半颗心',
        child: '按住底边的中点，把左半条底边往上折到竖直的中线上。',
        parent: '捏住左下角，让这条边像钟表指针一样转上去。',
        fold: { from: [-75, 25], to: [0, -50] },
      },
      {
        title: '合上右半颗心',
        child: '同样把右半条底边向上折，两条边在中间紧紧靠好。',
        parent: '用手指压一压下面新出现的爱心尖。',
        fold: { from: [75, 25], to: [0, -50] },
      },
      {
        title: '藏起左边的角',
        child: '把最左侧的小尖角向背后折一点。',
        parent: '帮孩子托起纸，提醒这次是往背后折。',
        fold: { from: [-62.5, -37.5], to: [-37.5, -37.5], behind: true },
      },
      {
        title: '藏起右边的角',
        child: '把右侧的小尖角也折到背后，和左边一样宽。',
        parent: '对比一下左右两边，捏紧折痕。',
        fold: { from: [62.5, -37.5], to: [37.5, -37.5], behind: true },
      },
      {
        title: '藏好两个小尖角',
        child: '把上面的两个尖角一起折到背后，给中间留出小凹口。',
        parent: '一人负责一边，对齐高度，一起把爱心压平。',
        fold: { from: [-25, -75], to: [-25, -51], behind: true, pair: true },
      },
      {
        title: '送出一颗心',
        child: '把爱心放在手心里，送给今天最想感谢的人。',
        parent: '和孩子轮流说一句“谢谢你陪我……”。',
      },
    ],
  },
]

export function paperAt(project: Project, step: number) {
  let layers: Layer[] = [{ points: project.paper, back: false }]
  for (const { fold } of project.steps.slice(0, step)) {
    if (fold) layers = applyFold(layers, fold)
  }
  return layers
}
