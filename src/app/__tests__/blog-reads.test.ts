import { beforeEach, describe, expect, it, vi } from "vitest";
import BlogPostPage, { generateMetadata } from "../blog/[slug]/page";
import { getBlogPostBySlug, getBlogPosts } from "@/lib/data";

const blogPost = vi.hoisted(() => ({ findFirst: vi.fn(), findMany: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { blogPost } }));
vi.mock("../blog/[slug]/BlogPostContent", () => ({ BlogPostContent: () => null }));

const input = { params: Promise.resolve({ slug: "sample" }) };
const row = {
  slug: "sample", title: "Example", tags: [], publishedAt: new Date("2026-02-01"),
  author: "Sample team", excerpt: "Short", content: "Full article", featured: false,
};

describe("public blog reads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    blogPost.findFirst.mockResolvedValue(row);
    blogPost.findMany.mockResolvedValue([row]);
    blogPost.update.mockResolvedValue({ id: "sample" });
  });

  it("does not select or send full articles in a listing", async () => {
    const [summary] = await getBlogPosts();
    expect(summary.title).toBe(row.title);
    expect(summary).not.toHaveProperty("content");
    expect(blogPost.findMany.mock.calls[0][0].select).not.toHaveProperty("content");
  });

  it("counts a page render once, leaving metadata and preview reads pure", async () => {
    expect((await generateMetadata(input)).title).toBe("Example");
    await getBlogPostBySlug("sample");
    expect(blogPost.update).not.toHaveBeenCalled();
    await BlogPostPage(input);
    expect(blogPost.update).toHaveBeenCalledTimes(1);
    expect(blogPost.findMany).toHaveBeenCalledWith(expect.objectContaining({
      take: 2, where: { status: "PUBLISHED", slug: { not: "sample" } },
    }));
  });

  it("does not count a missing article", async () => {
    blogPost.findFirst.mockResolvedValue(null);
    await expect(BlogPostPage(input)).rejects.toThrow();
    expect(blogPost.update).not.toHaveBeenCalled();
  });
});
