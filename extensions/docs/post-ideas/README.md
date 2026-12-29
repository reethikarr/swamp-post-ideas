# @reethikarr/post-ideas

A ranked backlog of blog post ideas, scored by recency and tag frequency. Local only, no network. Methods: add, rank.

## Methods

- `add`: saves an idea with a `title`, `tags` and a `source`.
- `rank`: returns the top ideas, scored by recency plus how often their tags appear.

## Example

```bash
swamp behavior run post-ideas add --input title="Why naps beat coffee" --input 'tags:json=["naps"]'
swamp behavior run post-ideas rank
```

## Limits

- Runs locally with no network, no secrets and no sign-in.
