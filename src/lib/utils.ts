import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
  addDays,
  format,
  startOfWeek,
  differenceInCalendarDays,
  differenceInMonths,
} from 'date-fns'
export const cn = (...args: ClassValue[]) => twMerge(clsx(...args))
export const dateOf = (day: string) => new Date(day + 'T12:00:00')
export const fmt = (date: Date) => format(date, 'yyyy-MM-dd')
export const today = () => fmt(new Date())
export const shift = (day: string, n: number) => (day ? fmt(addDays(dateOf(day), n)) : '')
export const week = (day: string) => fmt(startOfWeek(dateOf(day), { weekStartsOn: 1 }))
export const weekday = (day: string) => '周' + '日一二三四五六'[dateOf(day).getDay()]
export const shortDay = (day: string) => format(dateOf(day), 'M月d日')
export const longDay = (day: string) => day.slice(0, 4) + '年' + shortDay(day)
export function age(birth: string) {
  const start = dateOf(birth),
    now = dateOf(today())
  const months = differenceInMonths(now, start),
    days = differenceInCalendarDays(now, start)
  const label =
    months > 0
      ? (months >= 12 ? Math.floor(months / 12) + '岁' : '') +
        (months % 12 ? (months % 12) + '个月' : '')
      : days
        ? days + '天'
        : '出生第一天'
  return label + '　·　已陪伴 ' + days.toLocaleString('zh-CN') + ' 天'
}
