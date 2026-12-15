import { Button } from '@/components/ui/button'
import { chapters, illustration, leapArt, rabbitArt, title, type SceneProps } from './story'

export function PaperView({ page, reaction, interact }: SceneProps) {
  const chapter = page === null ? null : chapters[page]
  const scene = chapter?.scene
  const dark = scene === 'bedtime' && reaction % 2 === 1
  return (
    <Button
      className="story-paper"
      onClick={interact}
      aria-label={dark ? '点亮小灯' : chapter ? '互动插画 · ' + chapter.hint : '翻开封面'}
    >
      <img
        src={page === null ? '/bunny-star.png' : illustration(page)}
        alt={chapter?.description ?? title}
        draggable={false}
        className={dark ? 'lights-out' : ''}
      />
      {chapter && (
        <svg key={page + '-' + reaction} viewBox="0 0 600 280" aria-hidden>
          {dark && (
            <g className="paper-spark" fill="#ffe490">
              <polyline
                points="406,54 427,41 445,58 471,43 491,66 517,35"
                fill="none"
                stroke="#fff5b1"
                strokeWidth="1.2"
              />
              {[
                [406, 54],
                [427, 41],
                [445, 58],
                [471, 43],
                [491, 66],
                [517, 35],
              ].map(([x, y]) => (
                <circle key={x} cx={x} cy={y} r="3" />
              ))}
            </g>
          )}
          {scene === 'meadow' && (
            <>
              <ellipse cx="221" cy="250" rx="55" ry="9" fill="#122954" opacity=".4" />
              <image
                className={reaction ? 'paper-bunny' : ''}
                href={rabbitArt}
                x="94"
                y="34"
                width="222"
                height="222"
              />
            </>
          )}
          {scene === 'sky' && (
            <image
              className={reaction ? 'paper-leap' : ''}
              href={leapArt}
              x={reaction ? 177 : 80}
              y={reaction ? 35 : 79}
              width="270"
              height="152"
            />
          )}
          {(scene === 'meadow' || scene === 'sky') && (
            <g
              transform={
                scene === 'sky'
                  ? 'translate(142 -11) scale(.82)'
                  : reaction
                    ? 'translate(28 -7)'
                    : 'translate(28 70)'
              }
            >
              <path
                className="paper-star"
                fill="#ffcf54"
                stroke="#fff0a6"
                strokeWidth="6"
                strokeLinejoin="round"
                d="M370 62L385 92L418 97L393 121L399 154L370 138L341 154L347 121L322 97L355 92Z"
              />
            </g>
          )}
          {scene === 'pond' &&
            reaction > 0 &&
            [0, 1, 2].map((i) => (
              <ellipse
                key={i}
                className="paper-ring"
                cx="292"
                cy="212"
                rx={42 + i * 30}
                ry={6 + i * 6}
                fill="none"
                stroke="#ffeeb2"
                strokeWidth="2"
              />
            ))}
          {scene === 'trail' &&
            reaction > 0 &&
            Array.from({ length: 22 }, (_, i) => (
              <circle
                key={i}
                className="paper-spark"
                cx={310 - i * 8 + Math.sin(i * 0.56) * 35}
                cy={232 - i * 6.5}
                r={3.3 - i * 0.08}
                fill="#ffffac"
                style={{ animationDelay: i * 0.052 + 's' }}
              />
            ))}
        </svg>
      )}
    </Button>
  )
}
