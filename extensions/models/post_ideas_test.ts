import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { addIdea, rankIdeas } from "./post_ideas.ts";

const now = new Date("2026-12-29T00:00:00Z");

Deno.test("addIdea appends with a timestamp and normalised tags", () => {
  const out = addIdea([], {
    title: "Swamp tips",
    tags: [" Swamp ", "swamp", "Tips"],
    source: "notes",
  }, now);
  assertEquals(out.length, 1);
  assertEquals(out[0].tags, ["swamp", "tips"]);
  assertEquals(out[0].addedAt, now.toISOString());
});

Deno.test("addIdea rejects a duplicate title", () => {
  const items = addIdea([], { title: "A", tags: [], source: "" }, now);
  assertThrows(() =>
    addIdea(items, { title: " a ", tags: [], source: "" }, now)
  );
});

Deno.test("rankIdeas prefers newer ideas", () => {
  const old = new Date("2026-11-01T00:00:00Z");
  let items = addIdea([], { title: "old", tags: [], source: "" }, old);
  items = addIdea(items, { title: "new", tags: [], source: "" }, now);
  assertEquals(rankIdeas(items, 2, now).map((r) => r.title), ["new", "old"]);
});

Deno.test("rankIdeas boosts ideas whose tags are common", () => {
  let items = addIdea([], { title: "lone", tags: ["x"], source: "" }, now);
  items = addIdea(items, { title: "a", tags: ["hot"], source: "" }, now);
  items = addIdea(items, { title: "b", tags: ["hot"], source: "" }, now);
  const top = rankIdeas(items, 3, now).map((r) => r.title);
  assertEquals(top[2], "lone");
});

Deno.test("rankIdeas returns at most N", () => {
  let items = addIdea([], { title: "a", tags: [], source: "" }, now);
  items = addIdea(items, { title: "b", tags: [], source: "" }, now);
  assertEquals(rankIdeas(items, 1, now).length, 1);
});
