#!/usr/bin/env node
import { init } from "../lib/init.js";
import { version } from "../lib/package.js";
import { save } from "../lib/save.js";
import { update } from "../lib/update.js";

const usage = `Usage: edda <command>

Commands:
  init           Set up edda in this project
  save [message] Commit and push the record's changes
  update         Update edda to the latest version, wherever it's in use here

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
    case "update":
      // update installs things, so it takes no arguments: `edda update 0.4.0` shouldn't quietly
      // install the latest version instead.
      if (args.length > 0) unknown(`update ${args.join(" ")}`);
      else update(process.cwd());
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
      unknown(command);
  }
} catch (error) {
  console.error(`edda: ${error.message}`);
  process.exitCode = 1;
}

function unknown(name) {
  console.error(`Unknown command: ${name}\n\n${usage}`);
  process.exitCode = 1;
}
