// `edda update`: updates Edda to the latest version on npm wherever it's already in use: the
// global `edda` command that's running, the project's `edda-ai` dependency, and the files Edda
// put in the project, in that order. It uses npm for every step, and installs one version
// throughout, looked up once.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";
import { packageRoot } from "./package.js";
import { findRepository } from "./record-branch.js";

const sections = ["dependencies", "devDependencies", "optionalDependencies"];

export function update(cwd) {
  const global = isGlobalInstall();
  const dependency = findDependency(cwd);
  const project = findProject(cwd);

  // Each step is either something to update or a note saying why it's left alone.
  const steps = [];
  if (global) {
    steps.push({
      label: "the global edda command",
      run: (version) => npm(["install", "-g", `edda-ai@${version}`]),
    });
  }
  if (dependency?.prefix === null) {
    steps.push({
      note: `package.json lists edda-ai as "${dependency.spec}", so update left it as it is; change it by hand to update it.`,
    });
  } else if (dependency) {
    const style = dependency.prefix === "" ? ["--save-exact"] : ["--no-save-exact", `--save-prefix=${dependency.prefix}`];
    steps.push({
      label: "the project's edda-ai dependency",
      run: (version) => npm(["install", `edda-ai@${version}`, ...style], { cwd }),
    });
  }
  if (project.own) {
    steps.push({
      note: "This is Edda's own repository, so update left the project's files alone; node bin/edda.js init updates them from the checkout.",
    });
  } else if (project.setUp) {
    steps.push({
      label: "the project's files",
      run: (version) => npm(["exec", "--yes", `--package=edda-ai@${version}`, "--", "edda", "init"], { cwd }),
    });
  }

  if (steps.length === 0) {
    throw new Error(
      "there's nothing to update here: the edda command running isn't a global install, package.json doesn't list edda-ai, and the project isn't set up with Edda; to set Edda up, run npx edda-ai init",
    );
  }
  if (!steps.some((step) => step.run)) {
    for (const step of steps) console.log(step.note);
    return;
  }

  const version = latestVersion();
  const done = [];
  for (const step of steps) {
    if (step.note) {
      console.log(step.note);
      continue;
    }
    console.log(`Updating ${step.label} to ${version}.`);
    if (!step.run(version)) {
      const already = done.length === 0 ? "nothing was updated" : `${list(done)} ${done.length === 1 ? "was" : "were"} already updated`;
      throw new Error(`updating ${step.label} to ${version} failed, so update stopped and ${already}; once it's fixed, run edda update again`);
    }
    done.push(step.label);
  }
  console.log(`Edda is on ${version}.`);
}

// Asks npm which version its latest tag names, once, and checks the answer is a version.
function latestVersion() {
  const result = npm(["view", "edda-ai@latest", "version"], { capture: true });
  if (result.status !== 0) {
    const message = (result.error?.message ?? result.stderr).trim();
    throw new Error(`npm couldn't say which version of edda-ai is latest, so nothing was updated${message ? `:\n${message}` : ""}`);
  }
  const answer = result.stdout.trim();
  if (!/^\d+\.\d+\.\d+$/.test(answer)) {
    throw new Error(`npm's answer for the latest version of edda-ai wasn't a version ("${answer}"), so nothing was updated`);
  }
  return answer;
}

// True when the package that's running is the one in npm's global folder. npm masks anything
// shaped like a secret, such as a UUID, as ***, even in the path `npm root -g` prints, so each ***
// stands for part of one path segment. When npm can't say, it isn't a global install.
function isGlobalInstall() {
  const result = npm(["root", "-g"], { capture: true });
  if (result.status !== 0) return false;
  const root = result.stdout.trim();
  if (root === "") return false;
  const running = realpathOrNull(packageRoot);
  return expandMasked(root).some((folder) => realpathOrNull(join(folder, "edda-ai")) === running);
}

// The paths a path with *** in it could be, found by matching each masked segment against the
// directory it's in.
function expandMasked(path) {
  if (!path.includes("***")) return [path];
  const [first, ...rest] = path.split(/[\\/]+/);
  let paths = [first === "" ? sep : `${first}${sep}`];
  for (const segment of rest) {
    if (segment === "") continue;
    if (!segment.includes("***")) {
      paths = paths.map((dir) => join(dir, segment));
      continue;
    }
    const pattern = new RegExp(`^${segment.split("***").map(escapeRegExp).join(".+")}$`);
    paths = paths.flatMap((dir) => {
      try {
        return readdirSync(dir).filter((name) => pattern.test(name)).map((name) => join(dir, name));
      } catch {
        return [];
      }
    });
  }
  return paths;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function realpathOrNull(path) {
  try {
    return realpathSync(path);
  } catch {
    return null;
  }
}

// The edda-ai dependency in the current directory's package.json, if it lists one: its spec, and
// the prefix that spec keeps, "" for a plain version, "^" or "~", or null for any other spec,
// which update leaves alone.
function findDependency(cwd) {
  const pkg = readPackage(join(cwd, "package.json"));
  if (!pkg) return null;
  const section = sections.find((name) => typeof pkg[name]?.["edda-ai"] === "string");
  if (!section) return null;
  const spec = pkg[section]["edda-ai"];
  const match = /^([\^~]?)\d+\.\d+\.\d+$/.exec(spec.trim());
  return { section, spec, prefix: match ? match[1] : null };
}

// Whether the project is set up with Edda, and whether it's Edda's own repository. The root is
// where init works: the repository's root in git, and otherwise the current directory. The
// pointer block is committed with the code, so it marks a project set up by any version since
// 0.2.0, even in a fresh clone; .edda counts too, for a project whose pointer was removed.
function findProject(cwd) {
  const root = findRepository(cwd)?.top ?? cwd;
  const setUp =
    ["AGENTS.md", "CLAUDE.md"].some((name) => hasPointer(join(root, name))) ||
    lstatSync(join(root, ".edda"), { throwIfNoEntry: false }) !== undefined;
  const own = readPackage(join(root, "package.json"))?.name === "edda-ai";
  return { setUp, own };
}

function hasPointer(path) {
  if (!existsSync(path)) return false;
  return readFileSync(path, "utf8").split("\n").some((line) => line.startsWith("<!-- edda:begin"));
}

function readPackage(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`can't read ${path}: ${error.message}`);
  }
}

function list(items) {
  return items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

// Runs npm from PATH with the user's environment. Its output passes straight through, unless
// `capture` is set; then it's returned. On Windows npm is npm.cmd, which needs a shell, so there
// each argument is quoted for cmd.exe, where ^ is the escape character. The arguments are fixed
// flags, the package name and a checked version, so nothing from the project reaches the shell.
// Without capture it returns whether npm succeeded.
function npm(args, { cwd, capture = false } = {}) {
  const windows = process.platform === "win32";
  const command = windows ? `npm ${args.map((arg) => `"${arg}"`).join(" ")}` : "npm";
  const result = spawnSync(command, windows ? [] : args, {
    cwd,
    shell: windows,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    maxBuffer: 16 * 1024 * 1024,
  });
  return capture ? result : result.status === 0;
}
