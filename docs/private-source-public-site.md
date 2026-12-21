# Keep the source private on a free account

**Why:** GitHub Pages is free only for *public* repositories. Your source repository contains your original
photos, the passwords of client galleries and your Drive links — you don't want that public.

**Solution:** two repositories.

| Repository | Visibility | Contains |
|---|---|---|
| `my-portfolio` (this one) | **private** | everything: originals, `gallery.yml` with passwords, Drive links |
| `YOURNAME.github.io` | public | only the finished website (optimised photos, encrypted client galleries) |

A workflow builds the site in the private repo and pushes the result to the public one. Everything stays free.

## One-time setup (10 minutes)

1. **Create the public repository** `YOURNAME.github.io` (empty, public). Its Pages address will be
   `https://YOURNAME.github.io/`.
2. **Create a deploy key.** On your computer (macOS/Linux terminal; on Windows use Git Bash):
   ```bash
   ssh-keygen -t ed25519 -N "" -f deploy_key
   ```
   This creates two files: `deploy_key` (private) and `deploy_key.pub` (public).
3. In the **public** repo: *Settings → Deploy keys → Add deploy key* → paste the content of `deploy_key.pub`,
   tick **Allow write access**.
4. In the **private** repo: *Settings → Secrets and variables → Actions → New repository secret*
   → name `ACTIONS_DEPLOY_KEY`, value = the content of `deploy_key` (the whole file).
5. Delete both key files from your computer.
6. In the private repo, replace `.github/workflows/deploy.yml` with `docs/deploy-to-public-repo.yml.example`
   and change the `external_repository:` line to your public repo.
7. In `content/site.yml` set `url: https://YOURNAME.github.io/` (the build can't detect it automatically in this setup).
8. Push. When the workflow has run, open the **public** repo → *Settings → Pages* → Source: *Deploy from a branch*,
   branch `gh-pages`, folder `/ (root)`.

Done. From now on you only work in the private repo.

> The public repository is just a build output. Never edit it by hand — it is overwritten on every publish.
