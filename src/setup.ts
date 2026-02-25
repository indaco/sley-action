import * as core from "@actions/core";
import * as tc from "@actions/tool-cache";
import * as exec from "@actions/exec";
import * as fs from "node:fs";
import * as crypto from "node:crypto";
import * as path from "node:path";

import {
  type PlatformInfo,
  getPlatformInfo,
  getDownloadUrl,
  getChecksumUrl,
  getArchiveName,
} from "./platform.js";
import { resolveVersion } from "./version.js";

const TOOL_NAME = "sley";

export async function setup(): Promise<void> {
  const versionSpec = core.getInput("version");
  const token = core.getInput("token");

  const version = await resolveVersion(versionSpec, token);
  core.info(`Setting up sley v${version}...`);

  const platform = getPlatformInfo();

  // Check tool cache first
  let toolPath = tc.find(TOOL_NAME, version, platform.arch);

  if (toolPath) {
    core.info(`Found sley v${version} in tool cache`);
  } else {
    toolPath = await downloadAndCache(version, platform);
  }

  core.addPath(toolPath);
  core.setOutput("version", version);

  // Verify installation
  const exitCode = await exec.exec("sley", ["--version"], { silent: true });
  if (exitCode !== 0) {
    throw new Error("sley installation verification failed");
  }

  core.info(`sley v${version} is ready`);
}

async function downloadAndCache(
  version: string,
  platform: PlatformInfo,
): Promise<string> {
  const downloadUrl = getDownloadUrl(version, platform);

  core.info(`Downloading sley v${version} from ${downloadUrl}`);
  const archivePath = await tc.downloadTool(downloadUrl);

  // Verify checksum
  await verifyChecksum(archivePath, version, platform);

  core.debug("Extracting archive...");
  let extractedPath: string;
  if (platform.archiveExt === "zip") {
    extractedPath = await tc.extractZip(archivePath);
  } else {
    extractedPath = await tc.extractTar(archivePath);
  }

  // Verify binary exists at expected path
  const binaryName = process.platform === "win32" ? "sley.exe" : "sley";
  const binaryPath = path.join(extractedPath, binaryName);

  if (!fs.existsSync(binaryPath)) {
    throw new Error(
      `Binary not found at expected path: ${binaryPath}. ` +
        `The archive structure may have changed.`,
    );
  }

  // Make the binary executable (no-op on Windows)
  if (process.platform !== "win32") {
    const chmodExit = await exec.exec("chmod", ["+x", binaryPath]);
    if (chmodExit !== 0) {
      throw new Error(
        `Failed to make binary executable (chmod exit code: ${chmodExit})`,
      );
    }
  }

  // Cache the extracted directory
  const cachedPath = await tc.cacheDir(
    extractedPath,
    TOOL_NAME,
    version,
    platform.arch,
  );
  core.debug(`Cached sley at ${cachedPath}`);

  return cachedPath;
}

async function verifyChecksum(
  archivePath: string,
  version: string,
  platform: PlatformInfo,
): Promise<void> {
  const checksumUrl = getChecksumUrl(version);
  core.debug(`Downloading checksums from ${checksumUrl}`);

  let checksumFilePath: string;
  try {
    checksumFilePath = await tc.downloadTool(checksumUrl);
  } catch {
    core.warning("Checksum file not available, skipping verification");
    return;
  }

  const checksumContent = fs.readFileSync(checksumFilePath, "utf-8");
  const archiveName = getArchiveName(platform);
  const expectedHash = parseChecksum(checksumContent, archiveName);

  if (!expectedHash) {
    core.warning(`No checksum found for ${archiveName}, skipping verification`);
    return;
  }

  const actualHash = computeSha256(archivePath);

  if (actualHash !== expectedHash) {
    throw new Error(
      `Checksum mismatch for ${archiveName}:\n` +
        `  expected: ${expectedHash}\n` +
        `  actual:   ${actualHash}`,
    );
  }

  core.info("Checksum verified");
}

function parseChecksum(
  checksumContent: string,
  archiveName: string,
): string | null {
  for (const line of checksumContent.split("\n")) {
    // Format: "<hash>  <filename>"
    const parts = line.trim().split(/\s+/);
    if (parts.length === 2 && parts[1] === archiveName) {
      return parts[0];
    }
  }
  return null;
}

function computeSha256(filePath: string): string {
  const content = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(content).digest("hex");
}
