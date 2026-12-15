declare module 'cloudflare:workers' {
  export const env: {
    DB: unknown
    BUCKET: unknown
    DEEPSEEK_API_KEY?: string
    DEEPSEEK_MODEL?: string
    AI_DAILY_LIMIT?: string
  }
}
