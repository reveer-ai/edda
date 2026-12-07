#!/usr/bin/env node
import { init } from "../lib/init.js";
import { version } from "../lib/package.js";
import { save } from "../lib/save.js";

const usage = `Usage: edda <command>

Commands:
  init           Set up Edda in this project
  save [message] Commit and push the record's changes

Options:
  -h, --help     Show this help
  -v, --version  Show the version`;

const [command, ...args] = process.argv.slice(2);

try {
  switch (command) {
    case "init":
      init(process.cwd());
      break;
    case "save":
      save(process.cwd(), args[0]);
      break;
    case "-v":
    case "--version":
      console.log(version);
      break;
    case undefined:
    case "-h":
    case "--help":
      console.log(usage);
      break;
    default:
      console.error(`Unknown command: ${command}\n\n${usage}`);
      process.exitCode = 1;
  }
} catch (error) {
  console.error(`edda: ${error.message}`);
  process.exitCode = 1;
}
