import { execFileSync } from "node:child_process";

// Runs git without a shell and returns its output, minus trailing newlines. When git fails,
// it throws with git's own message, so the CLI reports it as `edda: <git's message>`.
export function git(args, { cwd, env, input } = {}) {
  try {
    return execFileSync("git", args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      input,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      maxBuffer: 256 * 1024 * 1024,
    }).replace(/\n+$/, "");
  } catch (error) {
    throw new Error(error.stderr?.trim() || error.message);
  }
}

// The same, for questions such as "does this branch exist?": it returns null when git fails.
export function gitOrNull(args, options) {
  try {
    return git(args, options);
  } catch {
    return null;
  }
}
