import type { Project } from "./types";

/** TODO(prisma): `prisma.project.findMany({ orderBy: { createdAt: "desc" } })` */
export const projects: Project[] = [
  { id: "prj_001", slug: "community-discord-bot", name: "Community Discord Bot", owner: "Claude Community Kenya", status: "In Development", description: "An AI-powered Discord bot for the community server. Handles FAQs, event reminders, and resource lookups.", stack: ["Node.js", "Discord.js", "Claude API"] },
  { id: "prj_002", slug: "cck-website", name: "Claude Community Kenya Website", owner: "Claude Community Kenya", status: "Live", description: "This website. Built with Claude Code as a showcase of AI-assisted development, with a paper-and-clay design, Kenyan patterns and community content.", stack: ["Next.js", "TypeScript", "Tailwind CSS"], demoUrl: "/" },
  { id: "prj_003", slug: "gleam", name: "Gleam", owner: "Fable 5.1 Build Day team", status: "Live", description: "Overall champion and Delight track winner at the Fable 5.1 Build Day. Something you would send to a friend.", stack: ["Claude API", "Fable 5.1"] },
  { id: "prj_004", slug: "loophole", name: "LoopHole", owner: "Fable 5.1 Build Day team", status: "In Development", description: "Breakthrough track winner: the hard thing the previous model could not do.", stack: ["Claude API", "Agents"] },
  { id: "prj_005", slug: "agentrixos", name: "AgentrixOS", owner: "Fable 5.1 Build Day team", status: "In Development", description: "Everyday track winner: a tool for a real recurring job you would use next week.", stack: ["Claude Code", "MCP"] },
];
