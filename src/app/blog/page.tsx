import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ListingUnavailable } from "@/components/karibu/ListingUnavailable";
import BlogLoading from "./BlogLoading";
import { BreadcrumbSchema } from "@/components/schema/BreadcrumbSchema";
import { COMMUNITY_SHARE_IMAGE, SITE_CONFIG } from "@/lib/constants";
import { getBlogPosts } from "@/lib/data";
import { KaribuBlog } from "@/components/karibu/KaribuBlog";
import { loadPublicPhotos } from "@/lib/hidden-photos";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Claude Code tutorials, meetup recaps, and developer insights from Kenya's Claude community. Learn to build with Claude in Africa.",
  alternates: {
    canonical: `${SITE_CONFIG.url}/blog`,
  },
  openGraph: {
    images: [COMMUNITY_SHARE_IMAGE],
    title: `Blog | ${SITE_CONFIG.name}`,
    description:
      "Claude Code tutorials, meetup recaps, and developer insights from Kenya's Claude community. Learn to build with Claude in Africa.",
    url: `${SITE_CONFIG.url}/blog`,
    siteName: SITE_CONFIG.name,
    type: "website",
  },
};

export default function BlogPage() {
  return <Suspense fallback={<BlogLoading />}><BlogIndex /></Suspense>;
}

async function BlogIndex() {
  // loadPublicPhotos never throws; it fails closed (see src/lib/hidden-photos.ts).
  const [posts, staticPhotos] = await Promise.all([
    getBlogPosts().catch(() => null),
    loadPublicPhotos(),
  ]);
  if (posts === null) {
    // Keep a transient read failure out of the ISR cache.
    await connection();
    return <ListingUnavailable listing="blog" />;
  }

  return (
    <>
      <BreadcrumbSchema items={[{ name: "Home", url: "/" }, { name: "Blog" }]} />
      <KaribuBlog posts={posts} mastheadPhoto={staticPhotos.masthead.blog} />
    </>
  );
}
