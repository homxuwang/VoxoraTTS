import { getAllBlogPosts, getBlogPostBySlug } from "@/lib/blog";
import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  renderBlogOgImage,
} from "@/lib/blog/og-card";

export const dynamic = "force-static";
export const alt = "VoxoraTTS Blog Article";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export function generateStaticParams() {
  return getAllBlogPosts().map((post) => ({ slug: post.slug }));
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug) ?? getAllBlogPosts()[0];
  return renderBlogOgImage(post, "ZH");
}
