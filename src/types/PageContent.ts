export interface PageContent {
  title: string;
  description: string;
  featuredPage?: { pageSlug?: string | null } | null;
}