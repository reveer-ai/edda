import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { skillsPath } from "./package.js";

// Installs edda's skills. They're installed files, like the pointer block: each run replaces them
// with the package's. Every skill goes in .agents/skills/<name>/, and when the project uses Claude
// Code, which reads skills only from .claude/skills/, it's linked from there too. The skills are
// committed with the project's code, so nothing here touches the ignore files.
export function installSkills(cwd) {
  const forClaude = existsSync(join(cwd, "CLAUDE.md")) || isDirectory(join(cwd, ".claude"));
  for (const name of readdirSync(skillsPath).sort()) {
    const source = join(skillsPath, name);
    if (!isDirectory(source)) continue;
    installSkill(cwd, name, source);
    if (forClaude) linkSkill(cwd, name, source);
  }
}

function installSkill(cwd, name, source) {
  const target = join(cwd, ".agents", "skills", name);
  const existing = lstatSync(target, { throwIfNoEntry: false });
  if (existing && sameFiles(source, target)) {
    console.log(`The ${name} skill in .agents/skills/ is up to date.`);
    return;
  }
  if (existing) rmSync(target, { recursive: true, force: true });
  copyDirectory(source, target);
  console.log(existing ? `Updated the ${name} skill in .agents/skills/.` : `Installed the ${name} skill in .agents/skills/.`);
}

// Links .claude/skills/<name> to the skill in .agents/skills/, replacing whatever is there: a
// copy, a broken link, or the plain file git writes for a link when core.symlinks is off. Where
// the system won't make the link, as on Windows without the permission, it copies the skill.
function linkSkill(cwd, name, source) {
  const path = join(cwd, ".claude", "skills", name);
  const target = `../../.agents/skills/${name}`;
  const existing = lstatSync(path, { throwIfNoEntry: false });
  if (existing?.isSymbolicLink() && readlinkSync(path) === target) {
    console.log(`The link to the ${name} skill in .claude/skills/ is up to date.`);
    return;
  }
  const wasCopy = existing?.isDirectory() && sameFiles(source, path);
  mkdirSync(dirname(path), { recursive: true });
  if (existing) rmSync(path, { recursive: true, force: true });
  try {
    symlinkSync(target, path, "dir");
  } catch (error) {
    if (error.code !== "EPERM" && error.code !== "EACCES") throw error;
    copyDirectory(source, path);
    console.log(
      wasCopy
        ? `The copy of the ${name} skill in .claude/skills/ is up to date (this system doesn't allow a link there).`
        : `Copied the ${name} skill to .claude/skills/, because this system doesn't allow a link there.`,
    );
    return;
  }
  console.log(existing ? `Updated the link to the ${name} skill in .claude/skills/.` : `Linked the ${name} skill from .claude/skills/.`);
}

function isDirectory(path) {
  return lstatSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

// Every file under a directory, by its path relative to it, with its content.
function files(dir, prefix = "", entries = new Map()) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (isDirectory(path)) files(path, `${prefix}${name}/`, entries);
    else entries.set(`${prefix}${name}`, readFileSync(path));
  }
  return entries;
}

// True when target is a real directory holding exactly the files source holds.
function sameFiles(source, target) {
  if (!isDirectory(target)) return false;
  const want = files(source);
  const have = files(target);
  return want.size === have.size && [...want].every(([path, content]) => have.get(path)?.equals(content));
}

function copyDirectory(source, target) {
  for (const [path, content] of files(source)) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    writeFileSync(join(target, path), content);
  }
  mkdirSync(target, { recursive: true });
}
