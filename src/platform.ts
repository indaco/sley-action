import * as os from "node:os";

export interface PlatformInfo {
  os: string;
  arch: string;
  archiveExt: string;
}

/**
 * Detect the current runner platform and architecture,
 * mapped to goreleaser's naming convention for sley releases.
 *
 * goreleaser template:
 *   {ProjectName}_{title Os}_{Arch}
 *   amd64 -> x86_64, arm64 -> arm64
 *   archives: tar.gz (linux/darwin), zip (windows)
 */
export function getPlatformInfo(): PlatformInfo {
  const platform = os.platform();
  const arch = os.arch();

  let mappedOs: string;
  switch (platform) {
    case "linux":
      mappedOs = "Linux";
      break;
    case "darwin":
      mappedOs = "Darwin";
      break;
    case "win32":
      mappedOs = "Windows";
      break;
    default:
      throw new Error(`Unsupported platform: ${platform}`);
  }

  let mappedArch: string;
  switch (arch) {
    case "x64":
      mappedArch = "x86_64";
      break;
    case "arm64":
      mappedArch = "arm64";
      break;
    default:
      throw new Error(`Unsupported architecture: ${arch}`);
  }

  const archiveExt = platform === "win32" ? "zip" : "tar.gz";

  return { os: mappedOs, arch: mappedArch, archiveExt };
}

/**
 * Build the archive filename for a platform (e.g. "sley_Linux_x86_64.tar.gz").
 */
export function getArchiveName(info: PlatformInfo): string {
  return `sley_${info.os}_${info.arch}.${info.archiveExt}`;
}

/**
 * Build the download URL for a specific sley version.
 */
export function getDownloadUrl(version: string, info: PlatformInfo): string {
  return `https://github.com/indaco/sley/releases/download/v${version}/${getArchiveName(info)}`;
}

/**
 * Build the checksum file URL for a specific sley version.
 * goreleaser produces: sley_<version>_checksums.txt
 */
export function getChecksumUrl(version: string): string {
  return `https://github.com/indaco/sley/releases/download/v${version}/sley_${version}_checksums.txt`;
}
