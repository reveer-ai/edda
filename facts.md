# Facts

Hard-won facts that no file in the repository shows. Each says where it came from and when; check again before relying on an old one.

## Claude Code

From its docs ([skills](https://code.claude.com/docs/en/skills), [memory](https://code.claude.com/docs/en/memory), [hooks](https://code.claude.com/docs/en/hooks), [subagents](https://code.claude.com/docs/en/sub-agents)), checked 2026-11-15 and 2026-11-16. The ones the pointer block relies on are also in the archived design `point-agents-at-record`.

- It finds project skills only in `.claude/skills/<name>/SKILL.md`. The docs don't mention `.agents/skills/`.
- At session start, only a skill's name and description load; the body loads when the skill is used. Neither the Claude Code docs nor the Agent Skills standard ([agentskills.io](https://agentskills.io)) offers a way to make a skill always load.
- It reads `AGENTS.md` only when there's no `CLAUDE.md`. A "Project instructions" setting (v2.1.277+) can make it read both. `CLAUDE.md` can pull in `AGENTS.md` with `@AGENTS.md`.
- `@path` imports work in `CLAUDE.md`, and in `AGENTS.md` when Claude Code reads it. Paths resolve relative to the importing file, imports nest up to four deep, and they're skipped inside code spans and fences.
- The project-root `CLAUDE.md` is re-read from disk after compaction. A `SessionStart` hook with the matcher `compact` also fires then and can add context.
- Block-level HTML comments are stripped from `CLAUDE.md` before the model sees it. That's why the seed index uses a Markdown comment, `[//]: # (...)`.
- The built-in Explore and Plan subagents start without `CLAUDE.md`. Other subagents get it, unless one sets `omitClaudeMd: true`.
- `.claude/rules/` files without `paths:` load at launch.
- The docs call `CLAUDE.md` "context, not enforced configuration", ask for concrete, verifiable rules, and suggest staying under 200 lines. Nothing official says IMPORTANT or ALL CAPS helps.
- **Verified by running it, 2026-11-16:** headless `claude -p`, with every file tool blocked, quoted `edda/index.md` exactly, both through a `CLAUDE.md` in a scratch repo and through `AGENTS.md` alone in this repo. The `[//]: # (...)` comment survived.
- `claude -p --tools ""` swallows the prompt; pipe the prompt on stdin instead.
- With every tool off (`--tools ""`), headless Claude Code has no skill listing, so it can't say which skills it found. With `--tools "Skill"` it lists them with their descriptions. That's how EDA-15 checked that 2.1.348 finds `edda-tend` through `.claude/skills/edda-tend`, a relative link to `../../.agents/skills/edda-tend` (2026-12-16).
- On Josh's Linux machine, `rg` in Claude Code's Bash is a shell function that runs Claude Code's bundled ripgrep, so `spawnSync("rg")` finds nothing and the tests skip the ripgrep test. A symbolic link named `rg` to `~/.local/share/claude/versions/<version>`, put first on `PATH`, makes it a real `rg` (2026-12-12).
- Its permission check blocked `npx -y yaml-lint` (2026-11-17); `ruby -ryaml` parses workflow YAML instead.
- **The record behind EDA-10's link** (`edda` linking to an ignored `.edda/` in the main checkout), tested 2026-12-04 with headless Claude Code 2.1.327, in a repository under `~/Library/Caches`:
  - Grep with no path finds nothing in the record, in the main checkout or a linked worktree: it doesn't follow the link, and `.ignore`'s `!/edda` doesn't change that. Glob with no path finds `.edda/index.md` in the main checkout only, never `edda/…`. Given the path `edda`, both find the record in both.
  - In the main checkout, the Write tool (with `acceptEdits`) and Bash in the sandbox can both write through the link. In a linked worktree, the Write tool asks for permission, because the link resolves outside the working directories, and the sandbox denies Bash's write. `--add-dir <main>/.edda` makes both work. So does `{"permissions":{"additionalDirectories":["<main>/.edda"]}}` in the main checkout's `.claude/settings.local.json`, which applies in linked worktrees too. For sandboxed Bash, the sandbox settings have to be in the same file: with `sandbox` passed through `--settings` and `additionalDirectories` in the file, the write was still denied.
  - **The import doesn't load in a linked worktree.** In the main checkout, `@edda/index.md` in `AGENTS.md` loads. In a linked worktree, the link resolves outside the project, so Claude Code treats it as an external import, which needs a one-time approval ("Allow external CLAUDE.md file imports?", stored as `hasClaudeMdExternalIncludesApproved` in `~/.claude.json`). Headless `claude -p` can't show that dialog: one run answered without the record, and four hung until they were killed. `additionalDirectories` doesn't change this: the check is whether the file is under the project directory (read in 2.1.327's code), and a run with the setting still answered without the record.
- **The record at `.edda/` with no link** (EDA-13), tested 2026-12-12 with headless Claude Code 2.1.337 on Josh's Linux machine (git 2.53.0, ripgrep 14.1.1), in repositories under `~/.cache` set up by 0.3.0's init with the link removed, the pointer changed to `@.edda/index.md`, and `.ignore` holding `!/.edda`. The same repositories with the link were the control.
  - `@.edda/index.md` loads in the main checkout and in a linked worktree with its own copy (two of two runs each). With 2.1.337, `@edda/index.md` through each worktree's own link loaded in both too.
  - **Grep with no path finds the record at `.edda/`**, in both kinds of checkout; through the link it finds nothing, as on 2026-12-04. Glob with no path finds `.edda/index.md` in both kinds of checkout. With the path `.edda`, both find the record in both layouts.
  - It's the `.ignore` line that does it: plain `rg` (without `--hidden`) finds `.edda/index.md` with `!/.edda` in `.ignore`, and nothing without it. A whitelist line in an ignore file overrides ripgrep's hidden-file filter as well as `.gitignore`.
  - The Write tool (with `acceptEdits`) and sandboxed Bash (`sandbox.enabled` in `.claude/settings.local.json`) both write into `.edda/` without a prompt, in the main checkout and a linked worktree. The same sandbox denied a write outside the project.
  - Checking out a branch that still tracks `edda/` puts its old files at `edda/` beside `.edda/`, leaving the record as it was; switching back deletes them. But 0.3.0's hook recreates the `edda` link on the next checkout, so a migration has to replace the hook.

## Other agent tools

- **Zed doesn't search `.edda/`** (Josh, 2026-12-12; whether VS Code does is unchecked). A reading of Zed's source on `main` that day (`crates/worktree`, `crates/project/src/project_search.rs`; partly summarised, not tested) found:
  - Zed's ignore rules come from `.gitignore`, `.git/info/exclude` and the global excludes file. There's no sign of `.ignore` or `.rgignore`, so edda's `!/.edda` line doesn't help in Zed.
  - The `file_scan_inclusions` setting (default `[".env*"]`) leaves a matching entry marked ignored but also "always included". The project-search walk appears to yield those entries with "include ignored" off. Open buffers of ignored files are still dropped, though, because that check skips `is_always_included`.
  - VS Code searches with ripgrep, and `search.useIgnoreFiles` is on by default, so it probably honors `.ignore`. Not confirmed.

- **Codex** ([AGENTS.md guide](https://developers.openai.com/codex/guides/agents-md), which now redirects to `learn.chatgpt.com/docs/agent-configuration/agents-md`; checked 2026-11-16): it reads `AGENTS.md` files from the repository root down to the current directory, at most one per directory, up to 32 KiB in total (`project_doc_max_bytes`). The guide doesn't mention imports.
- **Where tools look for skills** (community guides, not official docs, so unverified): Codex, Gemini CLI and Cursor read `.agents/skills/`; Copilot and OpenCode probably do too. Aider has no skills.

## Research on instruction files

Checked 2026-11-16.
- Gloaguen et al. ([arXiv 2602.11988](https://arxiv.org/abs/2602.11988)) says what the principles cite it for. Agents follow context files well, but the files don't raise task success and add about 20% to cost. Repository overviews don't help; the files are useful mainly for non-standard practices.
- McMillan ([arXiv 2605.10039](https://arxiv.org/pdf/2605.10039)) found no detectable effect of file size, position, architecture or contradictions on adherence, and found that compliance drops as a session goes on.

## OpenSpec 2.0.0

- It writes skills only, no `/opsx:*` command files. In Claude Code you run `/openspec-new-change` and so on.
- `--tools claude,agents` puts the real skills in `.agents/skills/` and symlinks them from `.claude/skills/`.
- Homebrew's formula only goes up to 1.17.0 (2026-11-15).
- `skip_specs: true` in a change's `.openspec.yaml` makes a change with no behavior change (docs or tooling).
- `openspec validate --strict` fails if a MODIFIED requirement drops or renames one of its existing scenarios.

## npm

- Right after a publish, the registry shows the version as accepted before it's listed, and lists it before its tarball downloads. A brand-new package briefly shows a `0.0.0-stage` placeholder ("Your package is being processed"); `edda-ai` still lists it. Measured for 0.2.0 (2026-11-17): accepted 12:23:01 UTC, listed 12:24:42, downloadable 12:29:26. Only one measurement; EDA-8's design is built on it.
- Trusted publishing needs npm 11.5.1+ and Node 22.14.0+. A new trusted publisher shows "Pending validation" until its first publish, and expires 2 days after it's created if nothing publishes. Provenance is automatic for a public package from a public repository.
- `npm view <pkg>@<missing version>` exits 1 with E404; to test for a version, check `npm view <pkg> versions --json` with `jq`. `--prefer-online` skips the local cache. `gitHead` records the commit a version was published from.
- The `files` field can include a dot-directory such as `.agents/skills/edda`.
- In this repository on Josh's Linux machine, `npx edda-ai` runs 0.1.0 from an old global install: `/usr/local/bin/edda`, which links into `/usr/local/lib/node_modules/edda-ai` and belongs to root (checked 2026-12-17). On 2026-12-12 it created a plain `edda/README.md` here. npm's own global folder there is nvm's, so `npm install -g edda-ai@latest` doesn't replace it; it has to be removed by hand. Outside the repository, `npx edda-ai` gets the latest. Until it's removed, run init and save here with `node bin/edda.js`.
- Inside edda's own repository, npm counts the repository itself as `edda-ai` at its `package.json` version. So `npx edda-ai@<v>` or `npm exec --package=edda-ai@<v> -- edda`, with `<v>` the checkout's version, installs nothing and runs whatever `edda` is first on `PATH` (the 0.1.0 above), or fails with `edda: not found` if there's none. Another exact version, or `@latest`, gets what was asked for (checked 2026-12-19, npm 11.20.0, checkout at 0.5.0).
- `npm install <pkg>@<v>` keeps a dependency in its section and writes `^<v>` by default. `--save-exact` writes `<v>`. `--no-save-exact --save-prefix=~` writes `~<v>`, even with `save-exact=true` in `.npmrc` (checked 2026-12-19, npm 11.20.0).
- npm prints `***` in place of anything shaped like a secret, such as a UUID, even in paths: `npm root -g` under a folder named with a UUID prints that segment masked (checked 2026-12-19, npm 11.20.0). There's no setting to turn it off.
- To update edda in a project, run `npx edda-ai update` (0.6.0 and later). A copy before 0.6.0 answers `Unknown command: update`, so the first time it's `npx edda-ai@latest update`, and an older global install needs `npm install -g edda-ai@latest` once. In edda's own repository, `update` only updates a global install that runs it; the repository's own files come from the checkout, with `node bin/edda.js init` (2026-12-20).

## GitHub

- Force-pushing `main` to history unrelated to an open PR's head closes that PR, and it can't be reopened if the branch was pushed again afterwards. PR #1 was lost this way on 2026-11-15 and replaced by #2.
- A force-push to `main` triggers `release.yml`; that's harmless when the version is already on npm.
- A squash commit rebuilt or reworded locally loses GitHub's "Verified" signature, and its committer becomes the local user. The EDA-1, EDA-2 and EDA-8 commits on `main` were rewritten this way (EDA-8's original was `1d133d0`, which PR #8 still links to).
- Relative file links in a PR description don't resolve; use full `blob/<branch>/…` URLs.
- `gh pr edit` on Josh's Linux machine fails with a GraphQL error about Projects (classic) and changes nothing (2026-12-16). Use `gh api -X PATCH repos/reveer-ai/edda/pulls/<n> -F body=@<file>`.
- `gh run rerun <run> --job <job id>` reruns one job and reuses earlier jobs' outputs. `gh release view --json isLatest` isn't a valid field; use `gh release list`.
- A workflow step can be tested locally: extract its `run` script with `ruby -ryaml` and run it with `bash -e` against stub commands on `PATH`.

## Linear

- An issue can't have an empty title.
- `AGENTS.md/CLAUDE.md` in a heading gets auto-linked as a URL; wrap it in backticks.
- Its GitHub integration moved EDA-10 to Done when #10 merged (2026-12-07). It didn't for EDA-11's #11 within a minute of the merge, though the branch had the issue's name, so check, and set it by hand if needed.

## git and ripgrep

Tested in scratch repositories for EDA-10, with git 2.54.0 (Apple Git-157), 2026-11-26 and 2026-11-29.
- `.git/info/exclude` is shared by every worktree (`git rev-parse --git-path info/exclude` in a linked worktree points to the main one), and applies whatever branch is checked out.
- `git worktree add` refuses a branch that another worktree already has checked out.
- ripgrep skips ignored paths, `.git/info/exclude` included, and doesn't follow symbolic links while walking a directory. A root `.ignore` with `!/edda/` makes it search a real `edda/` again, but not a symlinked one. A symlink named on the command line (`rg foo edda`), or `--follow`, is searched.
- `git subtree split --prefix=edda` gets this repository's record wrong: `edda/` was deleted in EDA-4 and re-added in EDA-9, and the split returned one commit, for EDA-9, whose parent is `main`'s EDA-8 commit (`17a95eb`). It would have pulled `main`'s whole history into the record's branch, and it dropped the EDA-2 and EDA-4 commits. Building the history with `git commit-tree` worked: for each commit in `git rev-list --reverse main -- edda`, commit its `<commit>:edda` tree (the empty tree where `edda/` was missing) with the original message, author and dates. That gave three commits, sharing no history with `main`.
- `git commit-tree` with the empty tree needs it written first: `git hash-object -w -t tree /dev/null`.
- **Checking out an old branch that still tracks `edda/` overwrites the record's checkout** (tested 2026-11-30, git 2.54.0, after EDA-10's `edda init` moved the record). In the main worktree, `git checkout old` succeeded silently and wrote `old`'s `edda/` files over the record's worktree: git treats ignored files as expendable, and the nested worktree doesn't protect them. An uncommitted change in the record was lost. Switching back to a branch that doesn't track `edda/` deleted those files from the record's checkout. Committed content comes back with `git -C edda checkout -- .`; uncommitted content doesn't. In a linked worktree, the old branch gets its own tracked `edda/` directory, so the post-checkout hook doesn't link it, and agents there see the old record.
- With `edda` as a symbolic link to a checkout elsewhere, checking out an old commit that tracks `edda/` replaces the link with a real directory and never writes through it; switching back deletes that directory and leaves the link gone (tested 2026-11-30, git 2.54.0). `git worktree add .git/edda edda` works: a worktree can live inside the git directory.
- **Codex's sandbox** (`codex sandbox -P :workspace`, its workspace-write mode; codex-cli 0.165.0, tested 2026-12-04 in repositories under `~/Library/Caches`, because it lets anything write under `/tmp`): in the main worktree, every write under `.git/` is denied, including through a link to `.git/edda`; a link to an ignored directory in the worktree's root, such as `.edda/`, is writable. From a linked worktree, writes through a link to anything in the main worktree are denied, since it's outside the workspace.
  - Granting it takes a permissions profile, not `sandbox_workspace_write.writable_roots` (ignored once a profile is in use; `codex sandbox` requires one). `[permissions.<name>]` with `extends = ":workspace"` and either `filesystem = {"<main>/.edda" = "write"}` or `workspace_roots = {"<main>/.edda" = true}` lets a linked worktree write the record (both tested with `-c`). Docs: learn.chatgpt.com/codex/permissions (Beta).
  - In a `.codex/config.toml` with `default_permissions = "<name>"`, it takes effect only when the project is trusted (`[projects."<path>"] trust_level = "trusted"` in `~/.codex/config.toml`). Trusting the main checkout covers its linked worktrees. Codex reads `.codex/config.toml` from the root of the worktree it runs in down to the current directory, so a linked worktree needs its own copy, and the path is absolute, so it can't be committed. A real `codex exec` in a linked worktree wrote the record with that file and a trusted main checkout; without the file it was denied. Untrusted, the file is ignored. The docs say `default_permissions` can't be combined with `sandbox_mode` in any loaded config, so a project file setting it could clash with the user's own sandbox settings.
- **A copy of the record in each worktree** (option B for EDA-10: a detached checkout of `edda` at `<worktree>/.edda`, with `edda` a relative link to it; tested 2026-12-05, git 2.54.0, codex-cli 0.165.0, Claude Code 2.1.327):
  - A `post-checkout` hook can run `git worktree add --detach <new worktree>/.edda edda` while `git worktree add` is creating the new worktree; git sets no `GIT_DIR` for it.
  - In a linked worktree, Codex's `:workspace` profile writes through the link, and headless Claude Code loads `@edda/index.md` (both failed with the link pointing at the main checkout).
  - `git checkout --detach edda` in a copy carries uncommitted edits along when they don't touch files that changed, and refuses, changing nothing, when they do.
  - Rechecked with EDA-10's own `edda init`, `edda save` and hook on 2026-12-06, in a linked worktree made by `git worktree add` after init's changes were committed: headless Claude Code loaded `@edda/index.md` (two of two runs), its Write tool with `acceptEdits` and its sandboxed Bash both wrote through the link without a prompt, and Codex's `:workspace` profile wrote too. Both Claude Code runs mentioned the pointer block's placeholder sentence about saving unprompted. A worktree branched before init's changes were committed has no pointer block, so nothing loads there.
  - **`git worktree remove` deletes the copy with its unsaved edits**, exit status 0, even without `--force`: git ignores `.edda`, so it doesn't count as a change. The copy's registration is left behind as prunable. Edits to tracked files would have blocked the removal.
- In the main worktree after EDA-10, `git log edda` fails as ambiguous ("both revision and filename"); use `refs/heads/edda` or end with `--`.
- A remote whose URL is a relative path resolves against the directory git runs in, so `git -C .edda push origin` fails for `origin = ../origin.git` (seen 2026-12-12 with 0.3.0's `edda save`).
- `git pull`, `git merge` and other fast-forwards don't run `post-checkout`; git runs `post-merge` after them instead (seen 2026-12-07: a pull that deleted `edda/` left the link missing).
- git reports a failing `post-checkout` hook as exit status 1 from `git checkout`/`git switch`, whatever status the hook returned.
- ripgrep searches standard input instead of the directory when stdin is a pipe or socket, as under Node's `spawnSync`; pass `stdio: ["ignore", …]` or a path.

## Shell (zsh on Josh's Mac)

- zsh doesn't split an unquoted `$VAR` into words; use arrays or functions.
- `$VAR:r…` is read as a filename modifier, so write `${VAR}:refs/…` in git refspecs.
- `git rm` of the only file in a directory removes the directory.
