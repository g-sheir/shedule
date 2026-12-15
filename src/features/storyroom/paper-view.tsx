import { useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { landscape } from './landscape'
import { rabbitArt, title, type SceneProps } from './story'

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
            <image href={rabbitArt} x="124" y="34" width="222" height="222" />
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
