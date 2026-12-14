import { createFileRoute } from '@tanstack/react-router'
import { handleApi } from '../../server/handler.server'

export const Route = createFileRoute('/api/$')({
  server: { handlers: { GET: handleApi, PUT: handleApi, DELETE: handleApi, POST: handleApi } },
})
