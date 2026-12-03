type RL = { limit(o: { key: string }): Promise<{ success: boolean }> };
export interface Env {
  ASSETS: Fetcher; DB: D1Database; MEDIA: R2Bucket;
  IMAGES?: { input(s: ReadableStream): { transform(o: { width?: number; fit?: string }): { output(o: { format: string; quality?: number }): Promise<{ response(): Response }> } } };
  // vars (tidak rahasia)
  SITE_URL: string; CSP_REPORT_ONLY?: string; EXTRA_ORIGINS?: string; CF_BEACON_TOKEN?: string;
  // secrets
  BETTER_AUTH_SECRET: string; SETUP_TOKEN?: string; ANALYTICS_SALT: string; CF_API_TOKEN?: string; CF_ZONE_ID?: string;
  RATE_LIMITER_LOGIN?: RL; RATE_LIMITER_ADMIN?: RL; RATE_LIMITER_UPLOAD?: RL; RATE_LIMITER_COLLECT?: RL; RATE_LIMITER_SEARCH?: RL;
}
