import type { Metadata } from "next";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { SITE_CONFIG } from "@/lib/constants";
import { getBlogPosts } from "@/lib/blog/queries";
import { KaribuBlog } from "@/components/karibu/KaribuBlog";
import { loadPublicPhotos } from "@/lib/hidden-photos";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: `Blog | ${SITE_CONFIG.name}`,
  description:
    "Claude Code tutorials, meetup recaps, and developer insights from Kenya's Claude community. Learn to build with Claude in Africa.",
  alternates: {
    canonical: `${SITE_CONFIG.url}/blog`,
  },
  openGraph: {
    title: `Blog | ${SITE_CONFIG.name}`,
    description:
      "Claude Code tutorials, meetup recaps, and developer insights from Kenya's Claude community. Learn to build with Claude in Africa.",
    url: `${SITE_CONFIG.url}/blog`,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
};

export default async function BlogPage() {
  // loadPublicPhotos never throws; it fails closed (see src/lib/hidden-photos.ts).
  const [posts, staticPhotos] = await Promise.all([
    getBlogPosts().catch(() => []),
    loadPublicPhotos(),
  ]);

  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Blog" }]} />
      <KaribuBlog posts={posts} mastheadPhoto={staticPhotos.masthead.blog} />
    </>
  );
}
