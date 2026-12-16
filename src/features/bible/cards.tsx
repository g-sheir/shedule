import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  GalleryHorizontal,
  MessagesSquare,
  Sprout,
  Square,
  Volume2,
} from 'lucide-react'
import { Button } from '@/components/ui/controls'
import { useReadAlong } from '@/features/storyroom/use-read-along'
import { useDiary } from '@/lib/diary'
import { comic, samples, stories, styles, type ArtStyle, type BibleStory } from './stories'
import './cards.css'

const preference = 'bud.bible.style'

function preferredStyle() {
  try {
    const id = localStorage.getItem(preference)
    return styles.find((style) => style.id === id) ?? comic
  } catch {
    return comic
  }
}

type Illustration = { art: ArtStyle; story: BibleStory }

function Portrait({ art, story }: Illustration) {
  const sheet = art === comic ? `comic-${story.sheet}` : art.id
  return (
    <span
      className="bible-portrait"
      role="img"
      aria-label={art === comic ? story.scene : story.name + '的' + art.label + '插画'}
    >
      <img
        src={`/bible-${sheet}.webp`}
        alt=""
        draggable={false}
        style={{ transform: `translateX(-${(story.panel * 100) / 3}%)` }}
      />
    </span>
  )
}

function ReadStory({ story, art }: Illustration) {
  const voice = useReadAlong(story.lines)
  return (
    <div className="bible-reading">
      <Portrait art={art} story={story} />
      <div className="line">
        <span>改编自{story.reference}</span>
        <Button variant="soft" onClick={() => voice.read()}>
          {voice.active === null ? (
            <>
              <Volume2 />
              听故事
            </>
          ) : (
            <>
              <Square />
              停止朗读
            </>
          )}
        </Button>
      </div>
      {voice.error && <p role="status">暂时无法朗读，和家人一起读一读吧。</p>}
      {story.lines.map((line, index) => (
        <p key={line} className={voice.active === index ? 'speaking' : ''}>
          {line}
        </p>
      ))}
      <p className="bible-insight">
        <strong>{story.theme}</strong>
        {story.insight}
      </p>
      <div className="bible-prompt">
        <strong>
          <MessagesSquare />
          一起聊聊
        </strong>
        <p>{story.question}</p>
        <strong>
          <Sprout />
          生活小练习
        </strong>
        <p>{story.practice}</p>
      </div>
    </div>
  )
}

function StoryCard({ art, story }: Illustration) {
  const { open } = useDiary()
  return (
    <Button
      className="bible-card"
      aria-label={`读${story.name}的故事《${story.title}》`}
      onClick={() => open(`${story.name} · ${story.title}`, <ReadStory art={art} story={story} />)}
    >
      <Portrait art={art} story={story} />
      <span className="bible-copy">
        <span className="bible-name">{story.name}</span>
        <span className="bible-theme">{story.theme}</span>
        <span>{story.title}</span>
        <span className="bible-source">
          <BookOpen />
          {story.reference}
          <ArrowRight />
        </span>
      </span>
    </Button>
  )
}

export default function Bible() {
  const [art, setArt] = useState(preferredStyle)
  const [compare, setCompare] = useState(false)
  const [person, setPerson] = useState(samples[0])
  const [filter, setFilter] = useState<'全部' | BibleStory['testament']>('全部')
  const visible = stories.filter((story) => filter === '全部' || story.testament === filter)

  function choose(style: ArtStyle) {
    if (filter === '新约') setFilter('全部')
    setArt(style)
    try {
      localStorage.setItem(preference, style.id)
    } catch {
      // Keep the choice in memory when browser storage is disabled.
    }
  }

  return (
    <section className="bible-page" aria-label="儿童圣经">
      <div className="bible-heading">
        <div>
          <h1>儿童圣经</h1>
          <p>{compare ? '选一位人物，对比五种画风。' : '选张人物卡，一起读故事。'}</p>
        </div>
        <Button variant="secondary" onClick={() => setCompare(!compare)}>
          {compare ? (
            <>
              <ArrowLeft />
              返回人物卡
            </>
          ) : (
            <>
              <GalleryHorizontal />
              对比画风
            </>
          )}
        </Button>
      </div>
      {compare ? (
        <>
          <div className="bible-people" role="group" aria-label="对比人物">
            {samples.map((story) => (
              <Button
                key={story.name}
                aria-pressed={person === story}
                onClick={() => setPerson(story)}
              >
                {story.name}
              </Button>
            ))}
          </div>
          <div className="bible-styles" role="group" aria-label="选择画风">
            {styles.map((style, i) => (
              <Button
                key={style.id}
                aria-label={style.label}
                aria-pressed={style === art}
                onClick={() => choose(style)}
              >
                <Portrait art={style} story={person} />
                <span className="bible-label">
                  <span>0{i + 1}</span>
                  {style.label}
                </span>
                {style === art && <Check />}
              </Button>
            ))}
          </div>
          <div className="bible-apply">
            <p>画风选择只应用于这三位人物，其余人物使用活力漫画。</p>
            <Button variant="primary" onClick={() => setCompare(false)}>
              用{art.label}看人物卡 <ArrowRight />
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="bible-filters">
            <div className="bible-people" role="group" aria-label="筛选人物">
              {(['全部', '旧约', '新约'] as const).map((option) => (
                <Button
                  key={option}
                  aria-pressed={filter === option}
                  onClick={() => setFilter(option)}
                >
                  {option}
                </Button>
              ))}
            </div>
            <span role="status">{visible.length} 位人物</span>
          </div>
          <div className="bible-cards">
            {visible.map((story) => (
              <StoryCard
                key={story.name}
                story={story}
                art={story.sheet === 'elders' ? art : comic}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
