const TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

export function bumpReleaseVersion(tag: string, bump: "patch" | "minor" | "major"): string | null {
  const match = TAG.exec(tag);

  if (match === null) {
    return null;
  }
  const [major, minor, patch] = match.slice(1).map(Number);

  if (bump === "major") {
    return `v${major + 1}.0.0`;
  }

  if (bump === "minor") {
    return `v${major}.${minor + 1}.0`;
  }
  return `v${major}.${minor}.${patch + 1}`;
}
