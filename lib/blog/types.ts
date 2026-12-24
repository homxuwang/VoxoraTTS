export type BlogCategory = "models" | "comparisons" | "guides" | "engineering";

export interface BlogTable {
  headers: string[];
  rows: string[][];
}

export interface BlogActionLink {
  label: string;
  description: string;
  href: string;
  cta: string;
}

export interface BlogSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: BlogTable;
  actionLinks?: BlogActionLink[];
  callout?: {
    title: string;
    body: string;
  };
}

export interface BlogFaq {
  question: string;
  answer: string;
}

export interface BlogLocalizedContent {
  title: string;
  excerpt: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  sections: BlogSection[];
  faqs: BlogFaq[];
  ctaTitle: string;
  ctaDescription: string;
}

export interface BlogPost {
  slug: string;
  publishedAt: string; // YYYY-MM-DD
  updatedAt?: string; // YYYY-MM-DD
  category: BlogCategory;
  tags: string[];
  readingMinutes: number;
  author: string;
  featuredModel?: string;
  zh: BlogLocalizedContent;
  en: BlogLocalizedContent;
}

export interface KoreanBlogPost {
  slug: string;
  publishedAt: string; // YYYY-MM-DD
  updatedAt?: string; // YYYY-MM-DD
  category: BlogCategory;
  tags: string[];
  readingMinutes: number;
  author: string;
  featuredModel?: string;
  ctaVoiceId?: string;
  ko: BlogLocalizedContent;
}

