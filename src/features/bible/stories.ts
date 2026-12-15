// Each illustration sheet has the same three scenes, from left to right.
export const styles = [
  { id: 'watercolor', label: '温柔水彩' },
  { id: 'clay', label: '黏土童偶' },
  { id: 'paper', label: '立体剪纸' },
  { id: 'comic', label: '活力漫画' },
  { id: 'gold', label: '星夜金彩' },
]

export type ArtStyle = (typeof styles)[number]

export const stories = [
  {
    name: '挪亚',
    panel: 0,
    scene: '挪亚托着衔来橄榄叶的鸽子，远处是方舟和彩虹',
    theme: '盼望',
    title: '鸽子带回的好消息',
    reference: '创世记 第 8 章',
    lines: [
      '洪水过后，挪亚从方舟里放出一只鸽子，想知道水退了没有。',
      '鸽子找不到落脚的地方，飞回来了。挪亚伸出手，把它接回方舟。',
      '又等了七天，挪亚再次放飞鸽子。傍晚，它衔着一片新摘的橄榄叶回来了！挪亚知道，水已经退下去了。',
    ],
    question: '如果你也在方舟上，看到这片小叶子，你会对大家说什么？',
  },
  {
    name: '路得',
    panel: 1,
    scene: '路得站在田野里，怀里抱着金黄的麦穗',
    theme: '关爱',
    title: '留给婆婆的麦子',
    reference: '路得记 第 2 章',
    lines: [
      '为了让自己和婆婆拿俄米有饭吃，路得跟在收割的人身后，捡起地上落下的麦穗。',
      '田地的主人波阿斯听说路得一直照顾婆婆，就请她一起吃饭，还让人多留些麦穗给她。',
      '路得一直忙到傍晚。她把打下来的大麦带回家，还把午饭时留下的食物拿给婆婆吃。',
    ],
    question: '今天你想为家里的谁做一件小事？你打算怎么做？',
  },
  {
    name: '但以理',
    panel: 2,
    scene: '光照进山洞，但以理在祷告，身旁有一只安静的狮子',
    theme: '信靠',
    title: '狮子坑里的那一夜',
    reference: '但以理书 第 6 章',
    lines: [
      '但以理每天都向上帝祷告。国王下令不许人这样做，但以理还是和往常一样，跪下来感谢上帝。',
      '但以理被扔进了狮子坑。那一夜，国王非常担心他，一点儿也睡不着。',
      '天刚亮，国王就跑到坑边呼喊但以理。坑里传来了回答！但以理说，上帝派天使闭住了狮子的口，他一点儿也没有受伤。',
    ],
    question: '你害怕的时候，最想和谁说说话？你想对他说什么？',
  },
]

export type BibleStory = (typeof stories)[number]
