import { z } from "zod"
import { faqs } from "@/data/faq"
import { SITE_SELF_DESCRIPTION } from "@/lib/constants"
import { getSocialLinks } from "@/lib/social-links"
import { defineTool, page } from "./shared"

export const aboutCommunity = defineTool({
  name: "about_community",
  title: "About the community",
  description: "Use for what Claude Community Kenya is, how to join, and common questions.",
  schema: z.strictObject({}),
  async run() {
    const links = await getSocialLinks()
    return {
      about: SITE_SELF_DESCRIPTION,
      join: {
        page: page("/join"),
        links: Object.fromEntries(Object.entries(links).filter(([, url]) => url !== null)),
      },
      faq: faqs.map((f) => ({ question: f.question, answer: f.answer })),
    }
  },
})
