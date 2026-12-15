export const rabbitArt = '/starlight-rabbit.png'
export const title = '小兔子的星空冒险'
export const bookmarkKey = 'bud:star-adventure:v1'

// Short phrases are both the read-along cues and the targets for tap-to-read.
export const chapters = [
  {
    title: '草丛里的光',
    lines: ['小兔在松树下', '捡到一颗星星。', '“别怕，', '我送你回家！”'],
    sky: ['#142654', '#5269a9', '#f8b394'],
    land: ['#404783', '#285673', '#147676'],
    hint: '点点小兔，和它一起出发',
    reply: '小兔蹦起来，星星也亮了！',
  },
  {
    title: '萤火虫的小路',
    lines: ['森林里黑漆漆的。', '星星眨了眨眼，', '萤火虫们', '排成一条金色的小路。'],
    sky: ['#0c2341', '#22607a', '#8acdb1'],
    land: ['#345579', '#146164', '#13524e'],
    hint: '点点星星，照亮森林',
    reply: '看，萤火虫在给我们带路！',
  },
  {
    title: '倒过来的天空',
    lines: ['湖里也有星星！', '小兔伸手一碰，', '满天的星光', '荡起了圆圆的波纹。'],
    sky: ['#24275d', '#5668b9', '#f599af'],
    land: ['#575391', '#423e80', '#267d99'],
    hint: '点点小兔，看看水面的波纹',
    reply: '叮咚，原来水里的是倒影！',
  },
  {
    title: '云朵做的台阶',
    lines: ['小兔爬上山顶，', '还差一点点！', '云朵们挤在一起，', '搭起了软绵绵的台阶。'],
    sky: ['#31285d', '#986daf', '#ffbc96'],
    land: ['#926699', '#694987', '#53447b'],
    hint: '点点小兔，跳上云朵',
    reply: '一、二、三，够到天空啦！',
  },
  {
    title: '窗前的晚安',
    lines: ['星星回到了天上。', '从那天起，', '每当小兔关上灯，', '窗外就有一颗星星说晚安。'],
    sky: ['#111945', '#293977', '#c08199'],
    land: ['#404278', '#2e3765', '#185164'],
    hint: '点点星星，说声晚安',
    reply: '晚安，小兔。明天见！',
  },
]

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
