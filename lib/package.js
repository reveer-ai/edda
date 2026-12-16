import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
export const { version } = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));
export const seedIndexPath = join(packageRoot, "seed", "index.md");
export const hookPath = join(packageRoot, "lib", "hook.sh");
export const skillsPath = join(packageRoot, "skills");
