@AGENTS.md

## gstack (recommended)

This project uses [gstack](https://github.com/garrytan/gstack) for some AI-assisted workflows. It is optional.
Install it with Bun (a recent version; 1.3.14 crashed during setup on Windows):

```bash
git clone --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack
cd ~/.claude/skills/gstack && ./setup --team
```

Use only these gstack commands, and only when the user asks for one, to limit usage:
`/office-hours`, `/plan-eng-review`, `/review`, `/qa`, `/qa-only`, `/design-review`, `/gstack-ship`,
`/browse`, `/careful`, `/freeze` (and `/unfreeze` to undo it).

Use /browse for all web browsing (Aside first, the bundled gstack browser as fallback). Use ~/.claude/skills/gstack/... for gstack file paths.
