import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pointer } from "../lib/init.js";
import { clone, commit, edda, eddaWithNpm, git, installGlobally, npmCalls, npmEnv, packageRoot, repo, snapshot, tempDir, writeFiles } from "./helpers.js";

const skillPath = join(".agents", "skills", "edda-tend", "SKILL.md");
const skill = readFileSync(join(packageRoot, "skills", "edda-tend", "SKILL.md"), "utf8");
const initCall = ["exec", "--yes", "--package=edda-ai@9.9.9", "--", "edda", "init"];
const globalCall = ["install", "-g", "edda-ai@9.9.9"];

const views = (calls) => calls.filter((args) => args[0] === "view");
const installs = (calls) => calls.filter((args) => args[0] === "install" && !args.includes("-g"));
const globalInstalls = (calls) => calls.filter((args) => args[0] === "install" && args.includes("-g"));
const execs = (calls) => calls.filter((args) => args[0] === "exec");
const lines = (stdout) => stdout.trimEnd().split("\n");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

// A copy of the package in a stand-in global folder: `bin` runs it, and `npm` makes the stand-in
// answer `npm root -g` with that folder.
function globalInstall() {
  const root = join(tempDir(), "lib", "node_modules");
  mkdirSync(root, { recursive: true });
  return { bin: installGlobally(root), npm: { root } };
}

// A git repository set up by this checkout's init, with the changes committed.
function setUpRepo(files = {}) {
  const { cwd } = repo({ files: { "README.md": "# Project\n", ...files } });
  const result = edda(["init"], cwd);
  assert.equal(result.status, 0, result.stderr);
  commit(cwd, "Set up Edda");
  return cwd;
}

function packageJson(cwd, deps) {
  writeFileSync(join(cwd, "package.json"), `${JSON.stringify({ name: "project", ...deps }, null, 2)}\n`);
}

test("the stand-in npm answers npm view with the chosen version and logs the call", () => {
  const log = join(tempDir(), "npm.log");
  const result = spawnSync("npm", ["view", "edda-ai@latest", "version"], { cwd: tempDir(), env: npmEnv({ latest: "1.2.3" }, log), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "1.2.3\n");
  assert.deepEqual(npmCalls(log), [["view", "edda-ai@latest", "version"]]);
});

// Finding the global command.

test("a global install updates itself globally", () => {
  const { bin, npm } = globalInstall();
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], tempDir(), { bin, npm });
  assert.equal(status, 0, stderr);
  assert.deepEqual(globalInstalls(calls), [globalCall]);
  assert.deepEqual(lines(stdout), ["Updating the global edda command to 9.9.9.", "added 1 package (stand-in, global)", "Edda is on 9.9.9."]);
});

test("a global install is found when npm masks part of its folder's path", () => {
  const uuid = "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";
  const base = tempDir();
  const root = join(base, `prefix-${uuid}`, "lib", "node_modules");
  mkdirSync(root, { recursive: true });
  const bin = installGlobally(root);
  const masked = join(base, "prefix-***", "lib", "node_modules");
  const { status, stderr, calls } = eddaWithNpm(["update"], tempDir(), { bin, npm: { root: masked } });
  assert.equal(status, 0, stderr);
  assert.deepEqual(globalInstalls(calls), [globalCall]);
});

test("a copy outside npm's global folder installs nothing globally", () => {
  const { npm } = globalInstall();
  for (const options of [{ npm }, { npm: { fail: ["root"] } }]) {
    const cwd = tempDir();
    packageJson(cwd, { dependencies: { "edda-ai": "^0.5.0" } });
    const { status, stderr, calls } = eddaWithNpm(["update"], cwd, options);
    assert.equal(status, 0, stderr);
    assert.deepEqual(globalInstalls(calls), []);
    assert.equal(installs(calls).length, 1);
  }
});

// Finding the dependency.

for (const [before, after, flags] of [
  ["^0.5.0", "^9.9.9", ["--no-save-exact", "--save-prefix=^"]],
  ["~0.5.0", "~9.9.9", ["--no-save-exact", "--save-prefix=~"]],
  ["0.5.0", "9.9.9", ["--save-exact"]],
]) {
  for (const section of ["dependencies", "devDependencies", "optionalDependencies"]) {
    test(`a dependency of ${before} in ${section} becomes ${after}`, () => {
      const cwd = tempDir();
      packageJson(cwd, { [section]: { "edda-ai": before } });
      const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd);
      assert.equal(status, 0, stderr);
      assert.deepEqual(installs(calls), [["install", "edda-ai@9.9.9", ...flags]]);
      const pkg = readJson(join(cwd, "package.json"));
      assert.equal(pkg[section]["edda-ai"], after);
      for (const other of ["dependencies", "devDependencies", "optionalDependencies"]) {
        if (other !== section) assert.equal(pkg[other], undefined);
      }
      assert.deepEqual(lines(stdout), ["Updating the project's edda-ai dependency to 9.9.9.", "added 1 package (stand-in)", "Edda is on 9.9.9."]);
      assert.deepEqual(execs(calls), [], "a project that isn't set up doesn't get init");
    });
  }
}

for (const spec of ["latest", "*", ">=0.4.0 <1", "https://example.com/edda-ai.tgz", "github:reveer-ai/edda", "file:../edda", "workspace:*"]) {
  test(`a dependency of "${spec}" is left alone, without asking npm for a version`, () => {
    const cwd = tempDir();
    packageJson(cwd, { devDependencies: { "edda-ai": spec } });
    const before = snapshot(cwd);
    const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd);
    assert.equal(status, 0, stderr);
    assert.equal(stdout, `package.json lists edda-ai as "${spec}", so update left it as it is; change it by hand to update it.\n`);
    assert.deepEqual(views(calls), []);
    assert.deepEqual(snapshot(cwd), before);
  });
}

test("a package.json without edda-ai isn't changed", () => {
  const cwd = setUpRepo();
  packageJson(cwd, { dependencies: { other: "^1.0.0" } });
  const before = readFileSync(join(cwd, "package.json"), "utf8");
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.deepEqual(installs(calls), []);
  assert.equal(readFileSync(join(cwd, "package.json"), "utf8"), before);
  assert.equal(existsSync(join(cwd, "package-lock.json")), false);
});

// Finding whether the project is set up.

test("a fresh clone with only the pointer block gets the new version's init", () => {
  const { origin } = repo({ files: { "AGENTS.md": `# Agents\n\n${pointer}` } });
  const cwd = clone(origin);
  assert.equal(existsSync(join(cwd, ".edda")), false);
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.deepEqual(execs(calls), [initCall]);
  assert.ok(existsSync(join(cwd, ".edda", "index.md")));
});

test("a project set up in an older layout is found by its pointer block", () => {
  const old = "<!-- edda:begin -->\n## The project record: `edda/`\n\nRead `edda/index.md`.\n<!-- edda:end -->\n";
  const { cwd } = repo({ files: { "CLAUDE.md": old, "edda/index.md": "# Old record\n" } });
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.deepEqual(execs(calls), [initCall]);
  assert.equal(readFileSync(join(cwd, ".edda", "index.md"), "utf8"), "# Old record\n");
});

test("a project with .edda but no pointer block gets init, which puts the pointer back", () => {
  const cwd = tempDir();
  writeFiles(cwd, { ".edda/index.md": "# Record\n" });
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.deepEqual(execs(calls), [initCall]);
  assert.match(readFileSync(join(cwd, "AGENTS.md"), "utf8"), /<!-- edda:begin -->/);
});

test("run from a subdirectory, update finds the pointer block at the repository's root", () => {
  const { cwd } = repo({ files: { "CLAUDE.md": pointer, "src/index.js": "\n" } });
  const { status, stderr, calls } = eddaWithNpm(["update"], join(cwd, "src"));
  assert.equal(status, 0, stderr);
  assert.deepEqual(execs(calls), [initCall]);
  assert.ok(existsSync(join(cwd, ".edda", "index.md")));
});

test("a project that lists edda-ai but isn't set up gets only its dependency updated", () => {
  const { cwd } = repo({ files: { "AGENTS.md": "# Agents\n", "package.json": JSON.stringify({ devDependencies: { "edda-ai": "^0.5.0" } }) } });
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.equal(installs(calls).length, 1);
  assert.deepEqual(execs(calls), []);
  assert.equal(existsSync(join(cwd, ".edda")), false);
});

test("in Edda's own repository, update leaves the project's files alone without asking npm for a version", () => {
  const { cwd } = repo({ files: { "AGENTS.md": pointer, "package.json": JSON.stringify({ name: "edda-ai", version: "0.6.0" }) } });
  const before = snapshot(cwd);
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /node bin\/edda\.js init/);
  assert.deepEqual(views(calls), []);
  assert.deepEqual(execs(calls), []);
  assert.deepEqual(snapshot(cwd), before);
});

// Nothing to update.

test("with nothing to update, update points to init and asks npm for nothing", () => {
  const cwd = tempDir();
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 1);
  assert.equal(stdout, "");
  assert.match(stderr, /^edda: there's nothing to update here/);
  assert.match(stderr, /npx edda-ai init/);
  assert.deepEqual(views(calls), []);
  assert.deepEqual(snapshot(cwd), {});
});

test("with only left-alone copies, update says why for each and exits 0", () => {
  const { cwd } = repo({ files: { "AGENTS.md": pointer, "package.json": JSON.stringify({ name: "edda-ai", devDependencies: { "edda-ai": "file:." } }) } });
  const before = snapshot(cwd);
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.equal(lines(stdout).length, 2);
  assert.match(lines(stdout)[0], /package\.json lists edda-ai as "file:\."/);
  assert.match(lines(stdout)[1], /node bin\/edda\.js init/);
  assert.deepEqual(views(calls), []);
  assert.deepEqual(snapshot(cwd), before);
});

// Asking npm for the version.

test("when npm can't say which version is latest, update shows npm's message and changes nothing", () => {
  const cwd = setUpRepo({ "package.json": JSON.stringify({ devDependencies: { "edda-ai": "^0.5.0" } }) });
  const before = snapshot(cwd);
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd, { npm: { fail: ["view"] } });
  assert.equal(status, 1);
  assert.match(stderr, /^edda: npm couldn't say which version of edda-ai is latest, so nothing was updated/);
  assert.match(stderr, /the stand-in npm was told to fail view/);
  assert.deepEqual(installs(calls), []);
  assert.deepEqual(execs(calls), []);
  assert.deepEqual(snapshot(cwd), before);
});

test("when npm's answer isn't a version, update changes nothing", () => {
  const cwd = setUpRepo({ "package.json": JSON.stringify({ devDependencies: { "edda-ai": "^0.5.0" } }) });
  const before = snapshot(cwd);
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd, { npm: { latest: "1.0" } });
  assert.equal(status, 1);
  assert.match(stderr, /^edda: npm's answer for the latest version of edda-ai wasn't a version \("1\.0"\)/);
  assert.deepEqual(installs(calls), []);
  assert.deepEqual(execs(calls), []);
  assert.deepEqual(snapshot(cwd), before);
});

// Updating.

test("a project set up with Edda gets the new version's init, which replaces an edited skill", () => {
  const cwd = setUpRepo();
  const head = git(cwd, ["rev-parse", "HEAD"]);
  writeFileSync(join(cwd, skillPath), "My own version of the skill.\n");
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.deepEqual(calls, [["root", "-g"], ["view", "edda-ai@latest", "version"], initCall]);
  assert.equal(lines(stdout)[0], "Updating the project's files to 9.9.9.");
  assert.match(stdout, /Updated the edda-tend skill in \.agents\/skills\//);
  assert.equal(lines(stdout).at(-1), "Edda is on 9.9.9.");
  assert.equal(readFileSync(join(cwd, skillPath), "utf8"), skill);
  assert.equal(git(cwd, ["rev-parse", "HEAD"]), head, "nothing is committed");
});

for (const where of ["in git", "outside git"]) {
  test(`all three copies are updated in order, with one version, ${where}`, () => {
    const { bin, npm } = globalInstall();
    let cwd;
    if (where === "in git") {
      cwd = setUpRepo();
    } else {
      cwd = tempDir();
      assert.equal(edda(["init"], cwd).status, 0);
    }
    const head = where === "in git" ? git(cwd, ["rev-parse", "HEAD"]) : null;
    packageJson(cwd, { devDependencies: { "edda-ai": "~0.5.0" } });
    writeFileSync(join(cwd, skillPath), "My own version of the skill.\n");

    const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd, { bin, npm: { ...npm, latest: "0.6.0" } });
    assert.equal(status, 0, stderr);
    assert.deepEqual(calls, [
      ["root", "-g"],
      ["view", "edda-ai@latest", "version"],
      ["install", "-g", "edda-ai@0.6.0"],
      ["install", "edda-ai@0.6.0", "--no-save-exact", "--save-prefix=~"],
      ["exec", "--yes", "--package=edda-ai@0.6.0", "--", "edda", "init"],
    ]);
    const out = lines(stdout);
    const steps = out.filter((line) => line.startsWith("Updating "));
    assert.deepEqual(steps, [
      "Updating the global edda command to 0.6.0.",
      "Updating the project's edda-ai dependency to 0.6.0.",
      "Updating the project's files to 0.6.0.",
    ]);
    assert.ok(out.indexOf(steps[2]) < out.findIndex((line) => line.includes("edda-tend skill")), "init's lines come after the files step's line");
    assert.equal(out.at(-1), "Edda is on 0.6.0.");
    assert.equal(readJson(join(cwd, "package.json")).devDependencies["edda-ai"], "~0.6.0");
    assert.equal(readJson(join(cwd, "package-lock.json")).packages["node_modules/edda-ai"].version, "0.6.0");
    assert.equal(readFileSync(join(cwd, skillPath), "utf8"), skill);
    if (head) assert.equal(git(cwd, ["rev-parse", "HEAD"]), head, "nothing is committed");
  });
}

test("a ^ range stays a ^ range when .npmrc sets save-exact", () => {
  const cwd = tempDir();
  packageJson(cwd, { devDependencies: { "edda-ai": "^0.5.0" } });
  writeFileSync(join(cwd, ".npmrc"), "save-exact=true\n");
  const { status, stderr } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.equal(readJson(join(cwd, "package.json")).devDependencies["edda-ai"], "^9.9.9");
});

test("a dependency that's left alone doesn't stop the project's files from updating", () => {
  const cwd = setUpRepo();
  packageJson(cwd, { devDependencies: { "edda-ai": "latest" } });
  const before = readFileSync(join(cwd, "package.json"), "utf8");
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd);
  assert.equal(status, 0, stderr);
  assert.equal(lines(stdout)[0], `package.json lists edda-ai as "latest", so update left it as it is; change it by hand to update it.`);
  assert.equal(lines(stdout)[1], "Updating the project's files to 9.9.9.");
  assert.equal(lines(stdout).at(-1), "Edda is on 9.9.9.");
  assert.deepEqual(installs(calls), []);
  assert.deepEqual(execs(calls), [initCall]);
  assert.equal(readFileSync(join(cwd, "package.json"), "utf8"), before);
});

test("in Edda's own repository, a global install still updates, and init doesn't run", () => {
  const { bin, npm } = globalInstall();
  const { cwd } = repo({ files: { "AGENTS.md": pointer, "package.json": JSON.stringify({ name: "edda-ai", version: "0.6.0" }) } });
  const before = snapshot(cwd);
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd, { bin, npm });
  assert.equal(status, 0, stderr);
  assert.deepEqual(globalInstalls(calls), [globalCall]);
  assert.deepEqual(execs(calls), []);
  assert.deepEqual(lines(stdout), [
    "Updating the global edda command to 9.9.9.",
    "added 1 package (stand-in, global)",
    "This is Edda's own repository, so update left the project's files alone; node bin/edda.js init updates them from the checkout.",
    "Edda is on 9.9.9.",
  ]);
  assert.deepEqual(snapshot(cwd), before);
});

// A failed step.

function everything() {
  const { bin, npm } = globalInstall();
  const cwd = setUpRepo({ "package.json": `${JSON.stringify({ devDependencies: { "edda-ai": "^0.5.0" } }, null, 2)}\n` });
  writeFileSync(join(cwd, skillPath), "My own version of the skill.\n");
  return { cwd, bin, npm };
}

test("a failed global install stops update before the dependency and the files", () => {
  const { cwd, bin, npm } = everything();
  const before = snapshot(cwd);
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd, { bin, npm: { ...npm, fail: ["install-g"] } });
  assert.equal(status, 1);
  assert.match(stderr, /the stand-in npm was told to fail install-g/);
  assert.match(stderr, /edda: updating the global edda command to 9\.9\.9 failed, so update stopped and nothing was updated; once it's fixed, run edda update again/);
  assert.deepEqual(installs(calls), []);
  assert.deepEqual(execs(calls), []);
  assert.doesNotMatch(stdout, /Edda is on/);
  assert.deepEqual(snapshot(cwd), before);
});

test("a failed dependency install stops update before the files", () => {
  const { cwd, bin, npm } = everything();
  const before = snapshot(cwd);
  const { status, stderr, calls } = eddaWithNpm(["update"], cwd, { bin, npm: { ...npm, fail: ["install"] } });
  assert.equal(status, 1);
  assert.match(stderr, /edda: updating the project's edda-ai dependency to 9\.9\.9 failed, so update stopped and the global edda command was already updated/);
  assert.deepEqual(globalInstalls(calls), [globalCall]);
  assert.deepEqual(execs(calls), []);
  assert.deepEqual(snapshot(cwd), before);
});

test("a failed init says the dependency was already updated", () => {
  const cwd = setUpRepo({ "package.json": JSON.stringify({ devDependencies: { "edda-ai": "^0.5.0" } }) });
  const { status, stdout, stderr, calls } = eddaWithNpm(["update"], cwd, { npm: { fail: ["exec"] } });
  assert.equal(status, 1);
  assert.match(stderr, /edda: updating the project's files to 9\.9\.9 failed, so update stopped and the project's edda-ai dependency was already updated/);
  assert.deepEqual(execs(calls), [initCall]);
  assert.doesNotMatch(stdout, /Edda is on/);
});
