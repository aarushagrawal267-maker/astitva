# Restore points ("rewind")

The founder may say **"rewind"**. Restore the site to the matching point below, then rebuild and republish.

| Restore point | Commit | What the site was like |
|---|---|---|
| **Before the 10 Dec 2026 changes** (default for "rewind") | `abc5a5592f922e301ca54e509772f5dfad879bc9` | Light (ivory) theme, typed ASTITVA wordmark, menu with Crafts, Kansa Lota present, footer with legal-entity placeholders, Contact Us page with the house email (no form), no Collaborations page, no founder's 4 pieces. |
| **10 Dec changes, published** (current live site) | `2ea7a0c` | Burgundy theme and every 10 Dec change, with the 4 founder pieces in 3D, 360° and the Viewing Room. |
| Before the imagined 3D models of the founder's 4 pieces | not recorded separately: the 3D work was mixed into WIP commits | Burgundy theme and all 10 Dec changes, with the 4 pieces as photos and cut-outs only (no 3D/360). |

## How to rewind (keeps history; nothing is force-pushed)

```bash
git checkout claude/eager-wright-ubpyve
git restore --source=<commit> --staged --worktree -- .
git commit -m "Rewind the site to <restore point>"
git push origin claude/eager-wright-ubpyve
pnpm install && pnpm build:pages
# then publish out/ (with .nojekyll) as the root of the gh-pages branch (see HANDOFF.md)
```

`git restore --source` brings every file back to that commit's content, including deleting files added since, while keeping all later work in history so it can be brought back.
