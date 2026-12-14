import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router'
import { QueryClientProvider, QueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import styles from '../style.css?url'
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
      },
      { name: 'theme-color', content: '#faf9f4' },
      { title: '小芽时光 · 家庭成长手记' },
    ],
    links: [
      { rel: 'icon', href: '/bud.svg' },
      { rel: 'stylesheet', href: styles },
    ],
  }),
  shellComponent: Document,
})
function Document({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 15000, networkMode: 'always' } },
      }),
  )
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={client}>
          {children}
          <Toaster position="top-center" />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}
