import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { SessionGate } from '@/features/auth/session'
import { DiaryApp } from '@/components/diary-app'
export const Route = createFileRoute('/')({
  validateSearch: z.object({
    page: z
      .enum([
        'home',
        'growth',
        'plan',
        'library',
        'drawing',
        'origami',
        'bible',
        'outing',
        'history',
      ])
      .optional()
      .catch(undefined),
  }),
  component: Home,
})
function Home() {
  const { page = 'home' } = Route.useSearch()
  return (
    <SessionGate>
      <DiaryApp page={page} />
    </SessionGate>
  )
}
