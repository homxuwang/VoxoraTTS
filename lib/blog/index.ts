import { BLOG_POSTS } from "./generated-posts";
import type { BlogCategory, BlogPost } from "./types";

export * from "./types";

export function getAllBlogPosts(): BlogPost[] {
  return BLOG_POSTS;
}

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

export function getRelatedBlogPosts(currentSlug: string, category: BlogCategory, limit = 3): BlogPost[] {
  const sameCategory = BLOG_POSTS.filter(
    (post) => post.slug !== currentSlug && post.category === category
  );
  const others = BLOG_POSTS.filter(
    (post) => post.slug !== currentSlug && post.category !== category
  );
  return [...sameCategory, ...others].slice(0, limit);
}
