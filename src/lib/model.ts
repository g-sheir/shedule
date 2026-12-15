import type { profiles, entries, books, readings } from '../../server/db/schema'
export const labels = { growth: '成长记录', plan: '家庭计划', outing: '周末打卡' }
export const categories = ['成长瞬间', '第一次', '童言童语', '身高体重', '亲子时光', '小小作品']
export type Kind = keyof typeof labels
export type Page = Kind | 'bible' | 'origami' | 'drawing' | 'library' | 'home' | 'history'
export type Photo = string | number
export type StoryPage = {
  scene: number
  pose: number
  companion: number
  prop: number
  copy: string
}
export type Story = { hero: number; friend: number; question: string; pages: StoryPage[] }
type PublicRow<T> = Omit<T, 'owner' | 'createdAt'>
export type Child = Omit<typeof profiles.$inferSelect, 'owner' | 'rev'> & { rev: string | null }
export type Entry = PublicRow<typeof entries.$inferSelect>
export type Book = PublicRow<typeof books.$inferSelect> & { pageCount?: number }
export type Reading = PublicRow<typeof readings.$inferSelect>
export type Diary = {
  child: Child
  items: Entry[]
  books: Book[]
  readings: Reading[]
  local?: boolean
  ai?: { text: boolean; storyboard: boolean; speech: boolean }
}
