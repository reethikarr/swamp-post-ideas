/**
 * `@reethikarr/post-ideas`: a small backlog of post ideas kept as swamp data.
 * `add` appends an idea; `rank` scores by recency and tag frequency.
 * No network.
 *
 * @module
 */

import { z } from "npm:zod@4.4.3";

/** One idea in the backlog. */
export interface Idea {
  title: string;
  tags: string[];
  source: string;
  addedAt: string;
}

/** An idea with its rank score. */
export interface Ranked extends Idea {
  score: number;
}

const DAY_MS = 86_400_000;
const TAG_WEIGHT = 0.2;

function normTags(tags: string[]): string[] {
  return [...new Set(tags.map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

/** Append an idea. Tags are trimmed, lowercased, de-duplicated; titles are unique. */
export function addIdea(
  items: Idea[],
  input: { title: string; tags: string[]; source: string },
  now: Date,
): Idea[] {
  const title = input.title.trim();
  if (!title) throw new Error("Title is empty");
  if (items.some((i) => i.title.toLowerCase() === title.toLowerCase())) {
    throw new Error(`Idea already in backlog: ${title}`);
  }
  return [...items, {
    title,
    tags: normTags(input.tags),
    source: input.source,
    addedAt: now.toISOString(),
  }];
}

/**
 * Score = recency (1 today, halves every 7 days) + 0.2 per backlog idea
 * sharing each of its tags. Ties keep insertion order.
 */
export function rankIdeas(items: Idea[], top: number, now: Date): Ranked[] {
  const freq = new Map<string, number>();
  for (const i of items) {
    for (const t of i.tags) freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  return items
    .map((i) => {
      const ageDays = Math.max(
        0,
        (now.getTime() - Date.parse(i.addedAt)) / DAY_MS,
      );
      const recency = 1 / (1 + ageDays / 7);
      const tagScore = i.tags.reduce((s, t) => s + (freq.get(t) ?? 1) - 1, 0);
      const score = Math.round((recency + TAG_WEIGHT * tagScore) * 1000) / 1000;
      return { ...i, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, top);
}

const ideaSchema = z.object({
  title: z.string(),
  tags: z.array(z.string()),
  source: z.string(),
  addedAt: z.string(),
});

type Context = {
  readResource: (name: string) => Promise<Record<string, unknown> | null>;
  logger: { info: (msg: string) => void };
  writeResource: (
    spec: string,
    name: string,
    data: Record<string, unknown>,
  ) => Promise<unknown>;
};

async function load(ctx: Context): Promise<Idea[]> {
  const cur = await ctx.readResource("backlog");
  return (cur?.items as Idea[] | undefined) ?? [];
}

/** The model definition: `add` stores an idea, `rank` returns the top N. */
export const model = {
  type: "@reethikarr/post-ideas",
  version: "2026.12.29.1",
  globalArguments: z.object({}),
  resources: {
    backlog: {
      description: "All post ideas",
      schema: z.object({ items: z.array(ideaSchema), updatedAt: z.string() }),
      lifetime: "infinite",
      garbageCollection: 20,
    },
    ranking: {
      description: "Top ideas from the last rank",
      schema: z.object({
        top: z.array(ideaSchema.extend({ score: z.number() })),
        rankedAt: z.string(),
      }),
      lifetime: "7d",
      garbageCollection: 5,
    },
  },
  methods: {
    add: {
      description: "Add an idea to the backlog",
      arguments: z.object({
        title: z.string().min(1),
        tags: z.array(z.string()).default([]),
        source: z.string().default(""),
      }),
      execute: async (
        args: { title: string; tags: string[]; source: string },
        ctx: Context,
      ) => {
        const now = new Date();
        const items = addIdea(await load(ctx), args, now);
        const handle = await ctx.writeResource("backlog", "backlog", {
          items,
          updatedAt: now.toISOString(),
        });
        ctx.logger.info(`Backlog now holds ${items.length} ideas`);
        return { dataHandles: [handle] };
      },
    },
    rank: {
      description: "Score ideas by recency and tag frequency; keep the top N",
      arguments: z.object({ top: z.number().int().min(1).default(5) }),
      execute: async (args: { top: number }, ctx: Context) => {
        const now = new Date();
        const top = rankIdeas(await load(ctx), args.top, now);
        const handle = await ctx.writeResource("ranking", "ranking", {
          top,
          rankedAt: now.toISOString(),
        });
        return { dataHandles: [handle] };
      },
    },
  },
};
