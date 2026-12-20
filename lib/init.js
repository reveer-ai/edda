import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { seedIndexPath } from "./package.js";
import { addIgnoreLines, findRepository, installHook, setUpRecord } from "./record-branch.js";
import { installSkills } from "./skills.js";

// The pointer block init keeps in AGENTS.md and CLAUDE.md. It's installed, not seeded:
// every run replaces it with this text.
export const pointer = `<!-- edda:begin -->
## The project record: \`.edda/\`

\`.edda/\` is this project's memory: a complete record of everything it has established that the work itself doesn't show, and the source of truth. It's persistent context that outlives every session, so an agent starting fresh, with only the work and this record, can carry on as if it had been here all along. You keep it that way. Take pride in it: it should hold everything true that matters, and nothing else.

**Start by reading \`.edda/index.md\`.** It indexes the record. If it's missing, run \`npx edda-ai init\` to bring the record into this checkout first. Read what your task needs before you act, and work from what's recorded. Save each change to it as you make it, with \`npx edda-ai save "<what changed>"\`.

@.edda/index.md
<!-- edda:end -->
`;

// Sets edda up. In a git repository the record lives on its own branch (see record-branch.js);
// outside git it's a plain .edda/ directory. Each step is safe to run again. The record goes
// first, so if it fails nothing else changes.
export function init(cwd) {
  const repo = findRepository(cwd);
  if (!repo) {
    moveOldDirectory(cwd);
    seedIndex(join(cwd, ".edda"));
    addPointer(cwd);
    installSkills(cwd);
    return;
  }
  setUpRecord(repo);
  addIgnoreLines(repo);
  installHook(repo);
  addPointer(repo.top);
  installSkills(repo.top);
}

// Outside git, renames edda/, where earlier versions kept the record, to .edda/, unless something
// is at .edda already.
function moveOldDirectory(cwd) {
  const old = join(cwd, "edda");
  const record = join(cwd, ".edda");
  if (!lstatSync(old, { throwIfNoEntry: false })?.isDirectory()) return;
  if (lstatSync(record, { throwIfNoEntry: false })) {
    throw new Error(
      `both ${old} and ${record} exist, so init can't tell which one is the record; move what you want to keep from edda/ into .edda/, delete edda/, then run edda init again`,
    );
  }
  renameSync(old, record);
  console.log("Moved the record from edda/ to .edda/.");
}

// Seeds the record's index in the given directory. An existing index is never overwritten.
export function seedIndex(dir, { quiet = false } = {}) {
  const target = join(dir, "index.md");
  if (existsSync(target)) {
    if (!quiet) console.log(".edda/index.md already exists, so it was left as it is.");
    return;
  }
  mkdirSync(dir, { recursive: true });
  copyFileSync(seedIndexPath, target, constants.COPYFILE_EXCL);
  console.log("Created .edda/index.md.");
}

// Finds the pointer block: the first end marker, paired with the nearest begin marker
// before it, so a stray begin marker never swallows the text after it.
function findBlock(lines) {
  const end = lines.findIndex((line) => line.startsWith("<!-- edda:end -->"));
  if (end < 0) return null;
  const begin = lines.slice(0, end).findLastIndex((line) => line.startsWith("<!-- edda:begin"));
  return begin < 0 ? null : { begin, end };
}

// Replaces the block where it is, or appends it after a blank line.
function withPointer(text) {
  const lines = text.split("\n");
  const block = findBlock(lines);
  if (block) {
    const replaced = [...lines.slice(0, block.begin), pointer.trimEnd(), ...lines.slice(block.end + 1)];
    return { text: replaced.join("\n"), replaced: true };
  }
  return { text: text === "" ? pointer : text.replace(/\n*$/, "\n\n") + pointer, replaced: false };
}

// Removes the block, along with the blank line init put before it when appending.
function withoutPointer(text) {
  const lines = text.split("\n");
  const block = findBlock(lines);
  if (!block) return text;
  let { begin } = block;
  const after = lines[block.end + 1];
  if (begin > 0 && lines[begin - 1] === "" && (after === "" || after === undefined)) begin -= 1;
  return [...lines.slice(0, begin), ...lines.slice(block.end + 1)].join("\n");
}

// True when CLAUDE.md imports AGENTS.md with a line of its own, outside fenced code.
// Only a clear import counts: a false match would leave Claude Code without the pointer.
function importsAgents(text) {
  let fenced = false;
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) fenced = !fenced;
    else if (!fenced && (trimmed === "@AGENTS.md" || trimmed === "@./AGENTS.md")) return true;
  }
  return false;
}

function samePath(a, b) {
  return realpathSync(a) === realpathSync(b);
}

function writePointer(cwd, name) {
  const path = join(cwd, name);
  const before = readFileSync(path, "utf8");
  const { text: after, replaced } = withPointer(before);
  if (after === before) {
    console.log(`The pointer to the record in ${name} is up to date.`);
    return;
  }
  writeFileSync(path, after);
  console.log(replaced ? `Updated the pointer to the record in ${name}.` : `Added a pointer to the record to ${name}.`);
}

// Points agents at the record from AGENTS.md and CLAUDE.md. A CLAUDE.md that imports
// AGENTS.md gets the pointer through the import, so it keeps no block of its own.
function addPointer(cwd) {
  const agents = join(cwd, "AGENTS.md");
  const claude = join(cwd, "CLAUDE.md");
  const hasAgents = existsSync(agents);
  const hasClaude = existsSync(claude);
  if (!hasAgents && !hasClaude) {
    writeFileSync(agents, pointer, { flag: "wx" });
    console.log("Created AGENTS.md with a pointer to the record.");
    return;
  }
  if (hasAgents) writePointer(cwd, "AGENTS.md");
  if (!hasClaude || (hasAgents && samePath(agents, claude))) return;
  const text = readFileSync(claude, "utf8");
  if (hasAgents && importsAgents(text)) {
    const without = withoutPointer(text);
    if (without === text) {
      console.log("CLAUDE.md imports AGENTS.md, so it was left as it is.");
    } else {
      writeFileSync(claude, without);
      console.log("Removed the pointer from CLAUDE.md, which now gets it from AGENTS.md.");
    }
    return;
  }
  writePointer(cwd, "CLAUDE.md");
}
