import type { MetadataRoute } from "next";

// Verdicts are evaluation data: AI training crawlers are asked to stay out. Search engines may index the site.
const AI_CRAWLERS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot", "Google-Extended",
  "Applebot-Extended", "Bytespider", "PerplexityBot", "Meta-ExternalAgent", "cohere-ai", "Diffbot", "Amazonbot",
];

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: AI_CRAWLERS, disallow: "/" }, { userAgent: "*", allow: "/" }],
  };
}
