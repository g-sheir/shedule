export const rabbitArt = '/starlight-rabbit.png'
export const leapArt = '/starlight-leap.webp'
export const title = '小兔子的星空冒险'
export const bookmarkKey = 'bud:star-adventure:v1'

// Short phrases are both the read-along cues and the targets for tap-to-read.
export const chapters = [
  {
    title: '草丛里的光',
    lines: ['小兔在松树下', '捡到一颗星星。', '“别怕，', '我送你回家！”'],
    scene: 'meadow',
    description: '晚霞洒在草地上，红围巾小兔朝草丛里的星星伸出爪子。',
    paper: ['#8caa47', '#526a31', '#273d28'],
    hint: '点点小兔，和它一起出发',
    reply: '小兔蹦起来，星星也亮了！',
  },
  {
    title: '萤火虫的小路',
    lines: ['“谁知道上山的路？”', '小兔问。', '一盏、两盏……', '萤火虫点起了小灯笼。'],
    scene: 'trail',
    description: '从小兔背后望去，萤火虫在古树之间串起一条蜿蜒的金色小路。',
    paper: ['#3d7248', '#145047', '#092d32'],
    hint: '点点萤火虫，照亮小路',
    reply: '看，萤火虫在给我们带路！',
  },
  {
    title: '倒过来的天空',
    lines: ['“家在水里吗？”', '小兔轻轻一碰，', '湖里的星星碎成了', '一圈圈金色的波纹。'],
    scene: 'pond',
    description: '小兔趴在木栈桥上，伸手去够湖里的星光。',
    paper: ['#594380', '#2b4283', '#131f52'],
    hint: '点点湖面，看看倒影',
    reply: '叮咚，原来水里的是倒影！',
  },
  {
    title: '云朵做的台阶',
    lines: ['“再高一点！”', '云朵搭起软软的台阶。', '小兔纵身一跃，', '把星星送回了天空。'],
    scene: 'sky',
    description: '小兔迎着晚霞飞跃粉紫色云海，长长的红围巾飘在身后。',
    paper: ['#f5a6a0', '#b678aa', '#594185'],
    hint: '点点云朵，送星星回家',
    reply: '一、二、三，够到天空啦！',
  },
  {
    title: '窗前的晚安',
    lines: ['那天夜里，', '小兔刚钻进被窝，', '窗外就亮起一盏小灯。', '“晚安，我也找到你的家啦。”'],
    scene: 'bedtime',
    description: '小兔抱着玩具睡着了，窗外的星星守着它。',
    paper: ['#995034', '#5a3140', '#201f45'],
    hint: '关掉小灯，说声晚安',
    reply: '晚安，小兔。明天见！',
  },
]

export function illustration(page: number) {
  return '/starlight-' + chapters[page].scene + '.webp'
}

export type SceneProps = {
  page: number | null
  reaction: number
  interact: () => void
  reduced: boolean
}

export function loadBookmark() {
  try {
    const value = Number(localStorage.getItem(bookmarkKey))
    if (Number.isInteger(value) && value > 0 && value <= chapters.length) return value
  } catch {
    // Private browsing can disable storage. Reading still works in memory.
  }
  return 0
}
