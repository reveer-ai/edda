import { spawnSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
export const seed = readFileSync(join(packageRoot, "seed", "index.md"), "utf8");
export const { version } = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));

export function tempDir() {
  return realpathSync(mkdtempSync(join(tmpdir(), "edda-test-")));
}

// Git's configuration for the tests, isolated from the machine's: a global file of its own, no
// system file, a fixed identity and `main` as the default branch. The ceiling keeps git from
// finding a repository above the temporary directory, so plain directories stay outside git.
const globalConfig = join(tempDir(), "gitconfig");
writeFileSync(
  globalConfig,
  "[user]\n\tname = Edda Test\n\temail = test@example.com\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgSign = false\n",
);
export const env = { ...process.env, GIT_CONFIG_GLOBAL: globalConfig, GIT_CONFIG_NOSYSTEM: "1", GIT_CEILING_DIRECTORIES: realpathSync(tmpdir()) };
for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_AUTHOR_DATE", "GIT_COMMITTER_DATE"]) delete env[name];

// Runs the real CLI the way a user would, in the given directory.
export function edda(args, cwd = tempDir()) {
  const result = spawnSync(process.execPath, [join(packageRoot, "bin", "edda.js"), ...args], {
    cwd,
    env,
    encoding: "utf8",
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, cwd };
}

// The stand-in for npm in test/fixtures/npm/: see the comment at its top for what it acts out.
export const npmStandIn = join(packageRoot, "test", "fixtures", "npm");

// The environment for running with the stand-in npm first on PATH. `npm` sets what it acts out:
// `latest` (the version `npm view` answers, by default 9.9.9), `root` (what `npm root -g`
// answers; unset, it fails) and `fail` (the calls that fail, such as ["install-g"]). Each call is
// logged to `log`; read it back with npmCalls.
export function npmEnv(npm = {}, log = join(tempDir(), "npm.log")) {
  const result = {
    ...env,
    PATH: `${npmStandIn}${delimiter}${env.PATH}`,
    EDDA_NPM_LOG: log,
    EDDA_NPM_LATEST: npm.latest ?? "9.9.9",
    EDDA_NPM_FAIL: (npm.fail ?? []).join(","),
  };
  if (npm.root) result.EDDA_NPM_ROOT = npm.root;
  else delete result.EDDA_NPM_ROOT;
  return result;
}

// The arguments of each call the stand-in logged, in order.
export function npmCalls(log) {
  return existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map((line) => JSON.parse(line).args) : [];
}

// Runs the CLI with the stand-in npm, set up as npmEnv describes. `bin` runs another copy of the
// CLI, such as one from installGlobally. It returns the CLI's result and `calls`, the arguments
// of each npm call in order.
export function eddaWithNpm(args, cwd = tempDir(), { npm = {}, bin = join(packageRoot, "bin", "edda.js") } = {}) {
  const log = join(tempDir(), "npm.log");
  const result = spawnSync(process.execPath, [bin, ...args], { cwd, env: npmEnv(npm, log), encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, cwd, calls: npmCalls(log) };
}

// Copies the package into `<root>/edda-ai`, as `npm install -g` would into npm's global folder,
// and returns the path of that copy's CLI.
export function installGlobally(root) {
  const target = join(root, "edda-ai");
  for (const name of ["bin", "lib", "seed", "skills", "package.json"]) {
    cpSync(join(packageRoot, name), join(target, name), { recursive: true });
  }
  return join(target, "bin", "edda.js");
}

// Runs git in a directory with the tests' configuration, and returns its output. It throws when
// git fails, unless `allowFailure` is set, and then it returns null.
export function git(cwd, args, { input, allowFailure = false } = {}) {
  const result = spawnSync("git", args, { cwd, env, input, encoding: "utf8" });
  if (result.status !== 0) {
    if (allowFailure) return null;
    throw new Error(`git ${args.join(" ")} failed in ${cwd}:\n${result.stderr}`);
  }
  return result.stdout.replace(/\n+$/, "");
}

export function writeFiles(root, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
}

// Commits the given files, or everything when none are given, and returns the new commit.
export function commit(cwd, message, files = {}, { author, date } = {}) {
  writeFiles(cwd, files);
  git(cwd, ["add", "-A"]);
  const args = ["commit", "-q", "--allow-empty", "-F", "-", ...(author ? [`--author=${author}`] : []), ...(date ? [`--date=${date}`] : [])];
  git(cwd, args, { input: message });
  return git(cwd, ["rev-parse", "HEAD"]);
}

// Builds a throwaway repository on `main` with one commit, and an origin: a bare repository in
// another temporary directory ("bare", the default), a path that doesn't exist ("unreachable"),
// or none ("none").
export function repo({ origin = "bare", files = { "README.md": "# Project\n" } } = {}) {
  const cwd = tempDir();
  git(cwd, ["init", "-q"]);
  commit(cwd, "Start the project", files);
  let originPath = null;
  if (origin === "bare") {
    originPath = join(tempDir(), "origin.git");
    git(tempDir(), ["init", "-q", "--bare", originPath]);
    git(cwd, ["remote", "add", "origin", originPath]);
    git(cwd, ["push", "-q", "-u", "origin", "main"]);
  } else if (origin === "unreachable") {
    originPath = join(tempDir(), "missing.git");
    git(cwd, ["remote", "add", "origin", originPath]);
  }
  return { cwd, origin: originPath };
}

// Clones a repository into a new temporary directory.
export function clone(origin) {
  const cwd = join(tempDir(), "clone");
  git(tempDir(), ["clone", "-q", origin, cwd]);
  return cwd;
}

// Every file, directory and link under root, for before/after comparisons. The repository's
// own .git directory is skipped; a worktree's .git file is kept.
export function snapshot(root, dir = root, entries = {}) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const key = relative(root, path);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) {
      entries[key] = `-> ${readlinkSync(path)}`;
    } else if (stat.isDirectory()) {
      if (key === ".git") continue;
      entries[`${key}/`] = null;
      snapshot(root, path, entries);
    } else {
      entries[key] = readFileSync(path, "utf8");
    }
  }
  return entries;
}

// The repository's refs, with what each points to.
export function refs(cwd) {
  return git(cwd, ["for-each-ref", "--format=%(refname) %(objectname)"]);
}

// Everything init could change in a repository: its files, its refs, its index and its hooks.
export function repoState(cwd) {
  const hooks = join(cwd, ".git", "hooks");
  return {
    files: snapshot(cwd),
    refs: refs(cwd),
    index: git(cwd, ["ls-files", "-s"]),
    head: git(cwd, ["rev-parse", "HEAD"], { allowFailure: true }),
    hooks: readdirSync(hooks).filter((name) => !name.endsWith(".sample")).map((name) => [name, readFileSync(join(hooks, name), "utf8")]),
    exclude: readFileSync(join(cwd, ".git", "info", "exclude"), "utf8"),
    worktrees: git(cwd, ["worktree", "list", "--porcelain"]),
  };
}
