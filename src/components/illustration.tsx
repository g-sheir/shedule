import { cn } from '@/lib/utils'
import type { Story } from '@/lib/model'
import { characters, names, poses, scenes, props } from '@/lib/artwork'
export { names, poses, scenes, props }
export const themes = {
  sleep: '安心入睡',
  courage: '鼓起勇气',
  friends: '认识朋友',
  share: '学会分享',
  feelings: '面对生气',
  nature: '观察自然',
}
export const covers = { sleep: 10, courage: 2, friends: 5, share: 3, feelings: 4, nature: 7 }

export function Actor({ hero, pose }: { hero: number; pose: number }) {
  const { sheet, row } = characters[hero]
  const { columns, rows } = sheet
  const x = ((pose % columns) * 100) / (columns - 1)
  const y = ((row + Math.floor(pose / columns)) * 100) / (rows - 1)
  return (
    <span
      aria-hidden
      className="actor"
      style={{
        backgroundImage: `url(${sheet.src})`,
        backgroundSize: `${columns * 100}% ${rows * 100}%`,
        backgroundPosition: `${x}% ${y}%`,
      }}
    />
  )
}
function Prop({ kind, color }: { kind: number; color: string }) {
  const drawings = [
    '',
    <>
      <path d="M53 62Q72 80 32 93" fill="none" stroke="#fff8d9" strokeWidth="2" />
      <path d="M49 2 20 22 53 65 78 23Z" fill={color} />
      <path d="M49 2 53 65 78 23Z" fill="#ffffff45" />
      <path d="M49 2L53 65M20 22L78 23" fill="none" stroke="#fff5cb" strokeWidth="2" />
      <path d="M45 74 64 80 42 86Z" fill="#ea7144" />
    </>,
    <>
      <path d="M6 45 94 45 71 77H30Z" fill="#e98c49" />
      <path d="M22 45 54 15 77 45Z" fill="#fff6d1" />
      <path d="M6 45 71 77 30 77Z" fill="#ffcf72" />
    </>,
    <>
      <path d="M51 58Q65 80 36 98" stroke="#fff" strokeWidth="2" fill="none" />
      <ellipse cx="50" cy="34" rx="24" ry="29" fill="#ed6844" />
      <ellipse cx="41" cy="20" rx="6" ry="9" fill="#ffc698" />
    </>,
    <>
      <path d="M50 37Q21 19 17 51T47 88Q79 96 84 59T50 37" fill="#e74d31" />
      <path d="M50 37Q52 17 41 12" fill="none" stroke="#673e23" strokeWidth="5" />
      <path d="M50 30Q53 4 85 12Q75 34 50 30" fill="#669747" />
      <ellipse cx="32" cy="47" rx="5" ry="9" fill="#ffad81" />
    </>,
    <>
      <path
        d="M50 4 61 35 95 38 69 59 77 92 50 73 23 92 31 59 5 38 39 35Z"
        fill="#ffdf66"
        stroke="#fff0a7"
        strokeWidth="3"
      />
    </>,
    <>
      <path d="M48 12V86Q58 100 65 82" fill="none" stroke="#90522e" strokeWidth="4" />
      <path d="M4 57C6 5 93 4 96 57Q71 45 50 57Q25 45 4 57" fill="#f5a436" />
      <path d="M50 18Q30 20 28 52L50 57 72 52Q66 21 50 18" fill="#ffdb72" />
    </>,
    <>
      <path d="M49 95V45" stroke="#4d7638" strokeWidth="6" />
      <path
        d="M49 62Q5 62 6 22Q49 18 49 62M49 46Q48 7 94 8Q95 46 49 46"
        fill="#91cc50"
        stroke="#4d7638"
        strokeWidth="2"
      />
    </>,
  ]

  return kind ? (
    <svg aria-hidden className={'storyProp prop' + kind} viewBox="0 0 100 100">
      {drawings[kind]}
    </svg>
  ) : null
}
export function Art({ story, index = 0 }: { story: Story; index?: number }) {
  const p = story.pages[index],
    duo = p.companion > 0
  const flip = !duo && (index % 2 === 1 || p.scene === 10) && p.prop !== 6
  const size = duo ? 40 : [48, 53, 44, 49][index % 4]
  const left = duo ? 7 : flip ? 43 : index % 3 === 2 ? 24 : 9
  const col = p.scene % 3,
    row = Math.floor(p.scene / 3)
  const palette = story.pages.map((page) => page.copy).join('')
  const color = palette.includes('柠檬黄')
    ? '#ffce43'
    : palette.includes('天空蓝')
      ? '#6bafdf'
      : palette.includes('橘子色')
        ? '#ff9634'
        : '#ff5247'
  const label =
    names[story.hero] +
    ' · ' +
    scenes[p.scene] +
    ' · ' +
    poses[p.pose] +
    (duo ? '，和' + names[story.friend] + '在一起' : '') +
    (p.prop ? '，' + props[p.prop] : '')

  return (
    <span
      className={cn('storyArt', flip && 'mirrored', duo && 'duo')}
      role="img"
      aria-label={label}
    >
      <span
        className="landscape"
        style={{ backgroundPosition: col * 50 + '% ' + (row * 100) / 3 + '%' }}
      />
      <span className="figure" style={{ left: left + '%', width: size + '%' }}>
        <Actor hero={story.hero} pose={p.pose} />
      </span>
      {duo && (
        <span className="figure pal">
          <Actor hero={story.friend} pose={p.companion - 1} />
        </span>
      )}
      <Prop kind={p.prop} color={color} />
    </span>
  )
}
const coverArt = [
  <>
    <circle cx="39" cy="24" r="12" fill="#ffe999" />
    <path d="M0 56L30 18L61 54 82 32 120 66H0" fill="#4d8972" />
    <path d="M0 59Q56 21 120 53V69H0" fill="#23594b" />
    <path d="M47 63Q80 35 98 60L113 69H40" fill="#a0c879" />
  </>,
  <>
    <path d="M75 4A29 29 0 1 0 95 40Q64 50 75 4" fill="#fff1b7" />
    <path
      d="M27 20v12m-6-6h12m60-14v8m-4-4h8M46 4v8m-4-4h8"
      stroke="#fff6cb"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path d="M0 60Q20 39 40 57Q70 67 80 56T120 52V68H0" fill="#c3c8ea" />
  </>,
  <>
    <path d="M17 63Q58 46 56 23M87 65Q70 38 73 23" stroke="#427664" strokeWidth="4" fill="none" />
    <g fill="#fff7df">
      <circle cx="56" cy="17" r="11" />
      <circle cx="46" cy="30" r="10" />
      <circle cx="65" cy="30" r="11" />
      <circle cx="56" cy="38" r="9" />
    </g>
    <circle cx="56" cy="28" r="7" fill="#f2ae48" />
    <path d="M73 31Q55 28 68 8L75 16 87 8Q97 26 73 31" fill="#e8693e" />
    <path d="M0 64Q43 49 120 57V69H0" fill="#77a275" />
  </>,
  <>
    <circle cx="84" cy="18" r="11" fill="#ffd876" />
    <path d="M57 6L30 38H57M61 13V38H80" fill="#fffaf0" />
    <path d="M27 41H87L78 53H40Z" fill="#d96a42" />
    <path d="M0 53Q18 44 36 53T72 53T120 54V68H0" fill="#4689ac" />
  </>,
]

export function Cover({ story, index }: { story?: Story | null; index: number }) {
  const n = index % coverArt.length
  return story ? (
    <span className="cover illustrated">
      <Art story={story} />
    </span>
  ) : (
    <span className={'cover cover-' + n}>
      <svg viewBox="0 0 120 66" aria-hidden preserveAspectRatio="xMidYMax slice">
        {coverArt[n]}
      </svg>
    </span>
  )
}
