export type ArticleStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export const STATUSES: ArticleStatus[] = ['draft', 'scheduled', 'published', 'archived'];
export const STATUS_LABEL: Record<ArticleStatus, string> = { draft: 'Draft', scheduled: 'Terjadwal', published: 'Terbit', archived: 'Diarsipkan' };

export interface Category { id: string; name: string; slug: string; description: string; seo_title: string | null; seo_description: string | null; sort_order: number }
export interface Tag { id: string; name: string; slug: string }
export interface MediaRow {
  id: string; object_key: string; mime_type: string; size_bytes: number; width: number | null; height: number | null;
  alt_text: string; caption: string; credit?: string; is_public: number; created_at: string; used_in?: number;
}
export interface ArticleRow {
  id: string; title: string; slug: string; excerpt: string; content: string;
  cover_media_id: string | null; og_media_id: string | null; category_id: string; status: ArticleStatus; is_featured: number;
  author_name: string; sources: string; published_at: string | null; created_at: string; updated_at: string;
  seo_title: string | null; seo_description: string | null; canonical_url: string | null;
}
export interface ArticleListItem extends Omit<ArticleRow, 'content'> { category_name: string; category_slug: string; cover_key: string | null }
export interface ArticleDetail extends ArticleRow { tags: Tag[]; category_slug: string }
export type Settings = Record<string, string>;
export const SETTING_KEYS = ['site_name', 'tagline', 'description', 'editor_name', 'contact_email', 'social_instagram', 'social_facebook', 'social_youtube', 'social_tiktok', 'social_x', 'ads_enabled', 'ads_client', 'ads_slot_home', 'ads_slot_article'] as const;
