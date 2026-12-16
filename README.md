# Edda

Edda keeps a project's record: what the project has established, written down in the repository, so any agent or person who starts fresh gets the full picture.

Agents start every session knowing nothing. What a project knows tends to be scattered: in one tool's private memory, old chats, a task tracker, the maintainer's head. Edda gives that knowledge one home inside the repository, which the project owns and any agent can read. The record holds what the work itself can't show: intent, decisions and why they were made, conventions, and hard-won facts.

## Get started

In your repository, run:

```sh
npx edda-ai init
```

This sets up three things:

- **`.edda/index.md`**, the way into your project's record. The record lives in `.edda/`, out of the way of your project's own files. It starts blank: what the record holds and how it's organized are up to your project's agents. From then on the file is yours, and running `edda init` again never overwrites it.
- **A pointer to the record** at the end of whichever of `AGENTS.md` and `CLAUDE.md` you have, so agents find the record at the start of every session. If you have neither, init creates `AGENTS.md`. The pointer imports the index with `@.edda/index.md`, so Claude Code loads it into every session, even after compaction. If your `CLAUDE.md` already imports `AGENTS.md`, the pointer goes only in `AGENTS.md`. The pointer belongs to Edda: init replaces it on every run, between its `<!-- edda:begin -->` and `<!-- edda:end -->` markers, and never adds it twice. It also tells agents to run `npx edda-ai init` if the record is missing.
- **Edda's skills**, in `.agents/skills/`, where Codex, OpenCode and other agents look for them. If you have `CLAUDE.md` or a `.claude/` directory, each skill is also linked from `.claude/skills/`, where Claude Code looks; where the system won't make the link, as on Windows without the permission, init copies the skill instead. Commit them with your code. Like the pointer, they belong to Edda: init replaces them on every run, and leaves your own skills alone.

Edda needs Node 18 or later and has no dependencies.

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

**Upgrading from 0.3.0.** 0.3.0 also made `edda`, a link to `.edda/`, in every worktree, and installed its hook as `post-merge` too. Run `edda init` in each worktree: it removes that worktree's link, replaces the `/edda` and `!/edda` ignore lines, removes the `post-merge` hook (putting back yours if Edda had kept it as `post-merge.pre-edda`), and updates the pointer. Commit the changes to `.gitignore`, `.ignore` and `AGENTS.md`/`CLAUDE.md`. Until init runs in a worktree, `edda save` there says so.

### Limits

- **Old branches** from before the record moved still track `edda/`. Checked out, they put that old record at `edda/`, beside `.edda/`, and their pointer reads it instead of the live record. Rebase them onto a branch that no longer tracks `edda/`.
- **Search tools that ignore `.ignore`** skip the record, since git ignores it and its name starts with a dot. Search it by its path (`.edda`).
- **Removing a worktree deletes unsaved changes to its copy**, without a warning, even with a plain `git worktree remove`: git ignores `.edda`, so it doesn't count as a change. Save before removing a worktree.
- **Worktrees see each other's changes only once they're saved.** A copy with unsaved changes to a file that changed stays behind until it's saved itself.
- **Branch protection** that matches every branch needs an exception for `edda`.
- **Hook managers** such as husky may replace the hook. Running `edda init` again sets up a worktree.

## Tending the record

Agents keep the record as they work, one change at a time, and over time it drifts. The `edda-tend` skill has an agent look at the whole record: check it against everything it can reach, fix what's wrong, take out what will never help anyone again, reshape what no longer fits, and add what's missing. It changes nothing but the record, and saves with `edda save`.

It's meant to run on a schedule, with no one watching; weekly suits most projects. Edda doesn't schedule it for you: use your agent's own scheduled tasks, or run it from cron or CI, for example `claude -p "Run the edda-tend skill"`. The first time it runs without a schedule, the skill suggests how to set one up in the agent you use.

What a pass can't settle on its own, such as a question only you can answer, or a call it made that you should check, it leaves in the record for you, with a line in `.edda/index.md` pointing to it. The next agent you work with raises those with you.

## Commands

| Command | What it does |
|---|---|
| `edda init` | Sets up Edda: `.edda/index.md` (unless it exists), the pointer in `AGENTS.md`/`CLAUDE.md` and the skills, and in git, the record's branch, this checkout's copy, the ignore lines and the hook |
| `edda save [message]` | Commits this checkout's changes to the record on the `edda` branch, updates the other worktrees' copies and pushes; the message defaults to `Update the record` |
| `edda --help` | Shows usage |
| `edda --version` | Shows the installed version |

## Status

This is an early release. `edda-tend` is the first skill; more, such as one for documenting the record, come later.

If you ran 0.1.0, your record is in `edda/README.md`. Init moves it with the rest of the record, to `.edda/README.md` (or onto the `edda` branch, in git), and adds `index.md` beside it, so move your record into the index yourself.

## License

MIT
