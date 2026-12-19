# edda

edda keeps a project's record: what the project has established, written down in the repository, so any agent or person who starts fresh gets the full picture.

Agents start every session knowing nothing. What a project knows tends to be scattered: in one tool's private memory, old chats, a task tracker, the maintainer's head. edda gives that knowledge one home inside the repository, which the project owns and any agent can read. The record holds what the work itself can't show: intent, decisions and why they were made, conventions, and hard-won facts.

## Get started

In your repository, run:

```sh
npx edda-ai init
```

This sets up three things:

- **`.edda/index.md`**, the way into your project's record. The record lives in `.edda/`, out of the way of your project's own files. It starts blank: what the record holds and how it's organized are up to your project's agents. From then on the file is yours, and running `edda init` again never overwrites it.
- **A pointer to the record** at the end of whichever of `AGENTS.md` and `CLAUDE.md` you have, so agents find the record at the start of every session. If you have neither, init creates `AGENTS.md`. The pointer imports the index with `@.edda/index.md`, so Claude Code loads it into every session, even after compaction. If your `CLAUDE.md` already imports `AGENTS.md`, the pointer goes only in `AGENTS.md`. The pointer belongs to edda: init replaces it on every run, between its `<!-- edda:begin -->` and `<!-- edda:end -->` markers, and never adds it twice. It also tells agents to run `npx edda-ai init` if the record is missing.
- **edda's skills**, in `.agents/skills/`, where most coding agents look for them. If you have `CLAUDE.md` or a `.claude/` directory, each skill is also linked from `.claude/skills/`, where Claude Code looks; where the system won't make the link, as on Windows without the permission, init copies the skill instead. Commit them with your code. Like the pointer, they belong to edda: init replaces them on every run, and leaves your own skills alone.

edda needs Node 18 or later and has no dependencies.

## In a git repository: the record's own branch

In a git repository, the record doesn't go through your code's branches and pull requests. It lives on a branch of its own, `edda`, which holds only the record and shares no history with your code, and you commit and push it directly with `edda save`. Init works from the repository's root, wherever in it you run it, and sets up:

- **The `edda` branch**, pushed to `origin` so the next clone finds it. If `origin` already has an `edda` branch, init uses that instead.
- **A copy of the record at `.edda/`** in the checkout you run it in: the branch checked out there with a detached `HEAD`. Each worktree gets its own copy, inside it, so agents there can read and write the record with their tools' default settings. Checking out your code's history never touches `.edda/`.
- **`/.edda` in `.gitignore`** and in `.git/info/exclude`, so your code's branches never track the record, including branches from before you ran init. A root `.ignore` with `!/.edda` lets `rg`, and agent tools built on it, search the record by default.
- **A `post-checkout` hook** that gives each new worktree you create with `git worktree add` its own copy. It goes wherever `core.hooksPath` points, and a `post-checkout` hook you already have is kept and still runs.

Commit the changes to `.gitignore`, `.ignore`, `AGENTS.md`/`CLAUDE.md` and the skills as usual. Nothing else is committed to your code's branches.

**Everyone runs `edda init`.** In a fresh clone, it checks out `origin`'s `edda` branch. In a worktree from before the hook, it adds that worktree's copy. Running it again is always safe, and fixes a missing copy.

**If your record is already tracked** with your code, as it was before this layout, init moves it onto the `edda` branch with its history: each commit that changed `edda/` becomes a commit on the branch, with its message, author and dates, and a `Code: <sha>` trailer naming the commit it came from. Uncommitted changes go on top as one more commit. Init then stages the removal of `edda/` from your current branch, for you to commit. Run this in your main checkout. If an `edda` branch already exists, init stops rather than guess which record is current.

**Saving the record.** `edda save "What changed"` commits everything that changed in this checkout's copy, rebases it onto the `edda` branch and `origin`'s, moves the branch, brings the other worktrees' copies up to date and pushes. Each commit ends with a `Code: <sha>` trailer naming the commit your checkout was on. With nothing to commit, it still catches the copies up. If a rebase hits a conflict, resolve it in `.edda/`, run `git -C .edda rebase --continue`, then run `edda save` again. With no `origin`, it saves locally without pushing. Outside git there's nothing to save, and it says so. The pointer block tells agents to save as soon as they change the record.

Outside git, init puts the record in a plain `.edda/` directory in the current directory, and you keep it however you like. If you have an `edda/` directory from an earlier version, init renames it to `.edda/`.

**Upgrading from 0.3.0.** 0.3.0 also made `edda`, a link to `.edda/`, in every worktree, and installed its hook as `post-merge` too. Run `npx edda-ai@latest update` (see [Updating edda](#updating-edda)) in one worktree, and `edda init` in each of the others: in each worktree, that removes the worktree's link, replaces the `/edda` and `!/edda` ignore lines, removes the `post-merge` hook (putting back yours if edda had kept it as `post-merge.pre-edda`), and updates the pointer. Commit the changes to `.gitignore`, `.ignore` and `AGENTS.md`/`CLAUDE.md`. Until init runs in a worktree, `edda save` there says so.

### Limits

- **Old branches** from before the record moved still track `edda/`. Checked out, they put that old record at `edda/`, beside `.edda/`, and their pointer reads it instead of the live record. Rebase them onto a branch that no longer tracks `edda/`.
- **Search tools that ignore `.ignore`** skip the record, since git ignores it and its name starts with a dot. Search it by its path (`.edda`).
- **Removing a worktree deletes unsaved changes to its copy**, without a warning, even with a plain `git worktree remove`: git ignores `.edda`, so it doesn't count as a change. Save before removing a worktree.
- **Worktrees see each other's changes only once they're saved.** A copy with unsaved changes to a file that changed stays behind until it's saved itself.
- **Branch protection** that matches every branch needs an exception for `edda`.
- **Hook managers** such as husky may replace the hook. Running `edda init` again sets up a worktree.

## Tending the record

Agents keep the record one change at a time, and over time it drifts. The `edda-tend` skill has an agent go over the whole record: fix what's wrong, remove what no longer helps, reshape what no longer fits, and add what's missing. It changes nothing but the record, and saves with `edda save`.

It's intended to run on a schedule, such as weekly, with no one watching. edda doesn't schedule it, but the skill suggests how to if nothing does yet. Whatever needs you, such as a question it couldn't settle, it leaves in the record for the next agent you work with to raise.

## Updating edda

To update edda, run:

```sh
npx edda-ai update
```

If you installed edda globally, `edda update` does the same. It asks npm once for the latest version, then installs exactly that version wherever edda is in use, in this order:

1. **The global install**, when the `edda` that's running is one you installed with `npm install -g`.
2. **The project's dependency**, when the `package.json` in the current directory lists `edda-ai`. npm updates `package.json`, its lockfile and `node_modules`. The dependency keeps its style, whatever your `.npmrc` says: `0.5.0` becomes `0.6.0`, `^0.5.0` becomes `^0.6.0` and `~0.5.0` becomes `~0.6.0`. Unlike `npm update`, this moves it beyond its range. Any other spec, such as a tag, a URL or a local path, is left as it is, for you to change by hand.
3. **The project's files**, when the project is set up with edda, by running the new version's `edda init`. It brings the pointer, the skills, and in git the ignore lines and the hook up to date, and moves an older layout to the current one, just as init does. Like init, it replaces skills you've edited, and leaves the changes for you to commit.

It prints a line before each step, with npm's and init's own output, and ends with `edda is on <version>.` If a step fails, it stops and says what it had already updated. The project's files come last, so they stay as they were, and running `update` again finishes the job. With nothing to update, it says so and points to `npx edda-ai init`.

**npm only.** `update` uses npm for every step. In a project that uses another package manager and lists `edda-ai`, it still runs npm, which can add a `package-lock.json` and leaves your own lockfile out of date.

**From a version before 0.6.0.** Earlier versions don't have `update`, and `npx edda-ai` runs a copy installed globally or in the project, however old. So the first time, run `npx edda-ai@latest update`. If you installed an older version globally, run `npm install -g edda-ai@latest` once; from then on, `edda update` keeps it up to date.

## Commands

| Command | What it does |
|---|---|
| `edda init` | Sets up edda: `.edda/index.md` (unless it exists), the pointer in `AGENTS.md`/`CLAUDE.md` and the skills, and in git, the record's branch, this checkout's copy, the ignore lines and the hook |
| `edda save [message]` | Commits this checkout's changes to the record on the `edda` branch, updates the other worktrees' copies and pushes; the message defaults to `Update the record` |
| `edda update` | Updates edda to the latest version on npm: the global install that runs it, the project's `edda-ai` dependency and the project's files, in that order |
| `edda --help` | Shows usage |
| `edda --version` | Shows the installed version |

## Status

This is an early release. `edda-tend` is the first skill; more, such as one for documenting the record, come later.

If you ran 0.1.0, your record is in `edda/README.md`. Init moves it with the rest of the record, to `.edda/README.md` (or onto the `edda` branch, in git), and adds `index.md` beside it, so move your record into the index yourself.

## License

MIT
