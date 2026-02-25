import * as core from "@actions/core";
import * as github from "@actions/github";

const REPO_OWNER = "indaco";
const REPO_NAME = "sley";

const SEMVER_REGEX = /^\d+\.\d+\.\d+(-[\w.]+)?(\+[\w.]+)?$/;

/**
 * Resolve the sley version to install.
 * If "latest", queries the GitHub API for the latest release tag.
 * Otherwise, validates and returns the version (stripping a leading "v" if present).
 */
export async function resolveVersion(
  versionSpec: string,
  token: string,
): Promise<string> {
  const cleaned = versionSpec.trim();

  if (cleaned === "latest" || cleaned === "") {
    return await getLatestVersion(token);
  }

  // Strip leading "v" if present
  const version = cleaned.replace(/^v/, "");

  if (!SEMVER_REGEX.test(version)) {
    throw new Error(
      `Invalid version: "${versionSpec}". Expected "latest" or a semver like "1.2.3"`,
    );
  }

  return version;
}

async function getLatestVersion(token: string): Promise<string> {
  core.debug("Resolving latest sley version from GitHub releases...");

  const octokit = github.getOctokit(token);
  const { data: release } = await octokit.rest.repos.getLatestRelease({
    owner: REPO_OWNER,
    repo: REPO_NAME,
  });

  const version = release.tag_name.replace(/^v/, "");
  core.debug(`Latest version: ${version}`);
  return version;
}
