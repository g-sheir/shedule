import { useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { landscape } from './landscape'
import { title, type SceneProps } from './story'

export function PaperView({ page, reaction, interact }: SceneProps) {
  const src = useMemo(() => (page === null ? '/bunny-star.png' : landscape(page)), [page])
  return (
    <Button
      className="story-paper"
      onClick={interact}
      aria-label={page === null ? '翻开封面' : '和小兔互动'}
    >
      <img src={src} alt={page === null ? title : ''} draggable={false} />
      {page !== null && (
        <svg key={reaction} viewBox="0 0 600 280" aria-hidden>
          <g className="paper-bunny" transform={page === 3 ? 'translate(0 -28)' : ''}>
            <ellipse cx="251" cy="250" rx="55" ry="9" fill="#122954" opacity=".4" />
            <g fill="#fff1d5">
              <circle cx="214" cy="220" r="14" />
              <ellipse cx="254" cy="209" rx="34" ry="42" />
              <ellipse cx="273" cy="244" rx="22" ry="11" />
              <ellipse cx="237" cy="104" rx="15" ry="52" transform="rotate(-24 237 104)" />
              <ellipse cx="268" cy="104" rx="15" ry="52" />
              <ellipse cx="261" cy="154" rx="46" ry="41" />
            </g>
            <path
              d="M229 186Q253 199 285 189 M238 190L211 208"
              stroke="#dc492c"
              strokeWidth="14"
              fill="none"
              strokeLinecap="round"
            />
            <ellipse cx="268" cy="89" rx="7" ry="27" fill="#ffb19b" />
            <circle cx="273" cy="146" r="6" fill="#372224" />
            <circle cx="275" cy="144" r="2" fill="white" />
            <ellipse cx="261" cy="162" rx="9" ry="5" fill="#ffac93" />
            <ellipse cx="304" cy="151" rx="5" ry="4" fill="#a95947" />
          </g>
          <path
            className="paper-star"
            transform={page === 4 ? 'translate(10 -42)' : ''}
            fill="#ffcf54"
            stroke="#fff0a6"
            strokeWidth="6"
            strokeLinejoin="round"
            d="M370 62L385 92L418 97L393 121L399 154L370 138L341 154L347 121L322 97L355 92Z"
          />
        </svg>
      )}
    </Button>
  )
}
