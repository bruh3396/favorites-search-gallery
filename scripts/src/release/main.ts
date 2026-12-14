import { execFileSync, spawnSync } from "child_process";
import { bumpReleaseVersion } from "./release_version_bumper";
import { createInterface } from "readline/promises";

type Bump = Parameters<typeof bumpReleaseVersion>[1];

const BUMPS: readonly Bump[] = ["patch", "minor", "major"];
const RELEASE_BRANCH = /^(main|release\/.+)$/;

async function confirm(question: string): Promise<boolean> {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await readline.question(question);

  readline.close();
  return answer.trim().toLowerCase() === "y";
}

function runGitCommand(...args: string[]): string {
  return execFileSync("git", args, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
}

function tryRunGitCommand(...args: string[]): string | null {
  try {
    return runGitCommand(...args);
  } catch {
    return null;
  }
}

function isWorkingTreeClean(): boolean {
  return runGitCommand("status", "--porcelain") === "";
}

function readCurrentBranch(): string {
  return runGitCommand("rev-parse", "--abbrev-ref", "HEAD");
}

function isInSyncWithRemote(branch: string): boolean {
  runGitCommand("fetch", "origin", branch, "--tags");
  return runGitCommand("rev-parse", "HEAD") === tryRunGitCommand("rev-parse", `origin/${branch}`);
}

function readLastTag(): string | null {
  return tryRunGitCommand("describe", "--tags", "--abbrev=0", "--match", "v*");
}

function tagExists(tag: string): boolean {
  return Boolean(tryRunGitCommand("tag", "--list", tag));
}

function pushTag(tag: string): boolean {
  runGitCommand("tag", tag);
  return tryRunGitCommand("push", "origin", tag) !== null;
}

function fail(message: string): never {
  console.error(`FAILED: ${message}`);
  process.exit(1);
}

function isReleaseBranch(branch: string): boolean {
  return RELEASE_BRANCH.test(branch);
}

function passesReleaseChecks(tag: string): boolean {
  const env = { ...process.env, RELEASE_VERSION: tag.replace(/^v/, "") };
  return spawnSync("npm", ["run", "release-checks"], { stdio: "inherit", shell: true, env }).status === 0;
}

function isBump(value: string | undefined): value is Bump {
  return BUMPS.includes(value as Bump);
}

async function main(): Promise<void> {
  const bump = process.argv[2];

  if (!isBump(bump)) {
    fail(`usage: release [${BUMPS.join("|")}]`);
  }

  if (!isWorkingTreeClean()) {
    fail("working tree is not clean, commit first");
  }
  const branch = readCurrentBranch();

  if (!isReleaseBranch(branch)) {
    fail(`not on main or a release/* branch (currently on ${branch})`);
  }

  if (!isInSyncWithRemote(branch)) {
    fail(`${branch} is not in sync with origin/${branch}, pull or push first`);
  }
  const lastTag = readLastTag() ?? fail("no v* tag behind HEAD to bump from");
  const nextTag = bumpReleaseVersion(lastTag, bump) ?? fail(`last tag '${lastTag}' is not in vMAJOR.MINOR.PATCH form`);

  if (tagExists(nextTag)) {
    fail(`tag ${nextTag} already exists, delete it first`);
  }
  console.log(`\n  last tag:  ${lastTag}\n  next:      ${nextTag}\n`);

  if (!passesReleaseChecks(nextTag)) {
    fail("npm run release-checks did not pass");
  }

  if (!(await confirm(`\nCreate and push tag ${nextTag}? [y/N] `))) {
    console.log("aborted, no tag created");
    return;
  }

  if (!pushTag(nextTag)) {
    fail(`could not push ${nextTag}`);
  }
  console.log(`\npushed ${nextTag}, watch the Actions tab, then upload the asset to Sleazyfork`);
}

main();
