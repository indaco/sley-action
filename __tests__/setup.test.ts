import * as core from "@actions/core";
import * as tc from "@actions/tool-cache";
import * as exec from "@actions/exec";
import * as fs from "node:fs";
import * as crypto from "node:crypto";
import * as github from "@actions/github";
import { setup } from "../src/setup.js";

jest.mock("@actions/core");
jest.mock("@actions/tool-cache");
jest.mock("@actions/exec");
jest.mock("@actions/github");

// Partial mock: preserve fs.promises (needed by @actions/core) while mocking sync APIs
jest.mock("node:fs", () => {
  const actual = jest.requireActual<typeof fs>("node:fs");
  return {
    ...actual,
    existsSync: jest.fn(),
    readFileSync: jest.fn(),
  };
});

jest.mock("node:crypto", () => ({
  createHash: jest.fn(),
}));

const mockedCore = core as jest.Mocked<typeof core>;
const mockedTc = tc as jest.Mocked<typeof tc>;
const mockedExec = exec as jest.Mocked<typeof exec>;
const mockedGithub = github as jest.Mocked<typeof github>;
const mockedFs = fs as jest.Mocked<typeof fs>;
const mockedCrypto = crypto as jest.Mocked<typeof crypto>;

// Default: linux x64
jest.mock("node:os", () => ({
  platform: jest.fn().mockReturnValue("linux"),
  arch: jest.fn().mockReturnValue("x64"),
}));

function setupChecksumMock(hash: string, archiveName: string): void {
  mockedTc.downloadTool
    .mockResolvedValueOnce("/tmp/archive.tar.gz")
    .mockResolvedValueOnce("/tmp/checksums.txt");
  mockedFs.readFileSync.mockImplementation(((path: string) => {
    if (path === "/tmp/checksums.txt") {
      return `${hash}  ${archiveName}\n`;
    }
    return Buffer.from("fake-archive-content");
  }) as typeof fs.readFileSync);

  const mockHasher = {
    update: jest.fn().mockReturnThis(),
    digest: jest.fn().mockReturnValue(hash),
  };
  mockedCrypto.createHash.mockReturnValue(mockHasher as unknown as crypto.Hash);
}

describe("setup", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedCore.getInput.mockImplementation((name: string) => {
      switch (name) {
        case "version":
          return "1.0.0";
        case "token":
          return "fake-token";
        default:
          return "";
      }
    });
    mockedExec.exec.mockResolvedValue(0);
    mockedFs.existsSync.mockReturnValue(true);
  });

  it("uses cached tool when available", async () => {
    mockedTc.find.mockReturnValue("/cached/sley/1.0.0/x86_64");

    await setup();

    expect(mockedTc.find).toHaveBeenCalledWith("sley", "1.0.0", "x86_64");
    expect(mockedTc.downloadTool).not.toHaveBeenCalled();
    expect(mockedCore.addPath).toHaveBeenCalledWith(
      "/cached/sley/1.0.0/x86_64",
    );
    expect(mockedCore.setOutput).toHaveBeenCalledWith("version", "1.0.0");
  });

  it("downloads, verifies checksum, and caches when not in cache", async () => {
    mockedTc.find.mockReturnValue("");
    setupChecksumMock("abc123", "sley_Linux_x86_64.tar.gz");
    mockedTc.extractTar.mockResolvedValue("/tmp/extracted");
    mockedTc.cacheDir.mockResolvedValue("/cached/sley/1.0.0/x86_64");

    await setup();

    expect(mockedTc.downloadTool).toHaveBeenCalledWith(
      "https://github.com/indaco/sley/releases/download/v1.0.0/sley_Linux_x86_64.tar.gz",
    );
    expect(mockedCrypto.createHash).toHaveBeenCalledWith("sha256");
    expect(mockedTc.extractTar).toHaveBeenCalledWith("/tmp/archive.tar.gz");
    expect(mockedFs.existsSync).toHaveBeenCalled();
    expect(mockedTc.cacheDir).toHaveBeenCalledWith(
      "/tmp/extracted",
      "sley",
      "1.0.0",
      "x86_64",
    );
    expect(mockedCore.addPath).toHaveBeenCalledWith(
      "/cached/sley/1.0.0/x86_64",
    );
  });

  it("resolves latest version via GitHub API", async () => {
    mockedCore.getInput.mockImplementation((name: string) => {
      switch (name) {
        case "version":
          return "latest";
        case "token":
          return "fake-token";
        default:
          return "";
      }
    });

    const getLatestRelease = jest.fn().mockResolvedValue({
      data: { tag_name: "v2.1.0" },
    });
    mockedGithub.getOctokit.mockReturnValue({
      rest: {
        repos: { getLatestRelease },
      },
    } as unknown as ReturnType<typeof github.getOctokit>);

    mockedTc.find.mockReturnValue("/cached/sley/2.1.0/x86_64");

    await setup();

    expect(mockedGithub.getOctokit).toHaveBeenCalledWith("fake-token");
    expect(mockedCore.setOutput).toHaveBeenCalledWith("version", "2.1.0");
  });

  it("fails when verification returns non-zero exit code", async () => {
    mockedTc.find.mockReturnValue("/cached/sley/1.0.0/x86_64");
    mockedExec.exec.mockResolvedValue(1);

    await expect(setup()).rejects.toThrow(
      "sley installation verification failed",
    );
  });

  it("fails when binary not found after extraction", async () => {
    mockedTc.find.mockReturnValue("");
    setupChecksumMock("abc123", "sley_Linux_x86_64.tar.gz");
    mockedTc.extractTar.mockResolvedValue("/tmp/extracted");
    mockedFs.existsSync.mockReturnValue(false);

    await expect(setup()).rejects.toThrow("Binary not found at expected path");
  });

  it("fails on checksum mismatch", async () => {
    mockedTc.find.mockReturnValue("");
    mockedTc.downloadTool
      .mockResolvedValueOnce("/tmp/archive.tar.gz")
      .mockResolvedValueOnce("/tmp/checksums.txt");
    mockedFs.readFileSync.mockImplementation(((path: string) => {
      if (path === "/tmp/checksums.txt") {
        return "expected_hash  sley_Linux_x86_64.tar.gz\n";
      }
      return Buffer.from("fake-content");
    }) as typeof fs.readFileSync);

    const mockHasher = {
      update: jest.fn().mockReturnThis(),
      digest: jest.fn().mockReturnValue("different_hash"),
    };
    mockedCrypto.createHash.mockReturnValue(
      mockHasher as unknown as crypto.Hash,
    );

    await expect(setup()).rejects.toThrow("Checksum mismatch");
  });

  it("warns but continues when checksum file is unavailable", async () => {
    mockedTc.find.mockReturnValue("");
    mockedTc.downloadTool
      .mockResolvedValueOnce("/tmp/archive.tar.gz")
      .mockRejectedValueOnce(new Error("404"));
    mockedTc.extractTar.mockResolvedValue("/tmp/extracted");
    mockedTc.cacheDir.mockResolvedValue("/cached/sley/1.0.0/x86_64");

    await setup();

    expect(mockedCore.warning).toHaveBeenCalledWith(
      "Checksum file not available, skipping verification",
    );
    expect(mockedCore.addPath).toHaveBeenCalled();
  });
});

describe("setup (windows)", () => {
  const originalPlatform = process.platform;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(process, "platform", { value: "win32" });

    const osMock = jest.requireMock("node:os") as {
      platform: jest.Mock;
      arch: jest.Mock;
    };
    osMock.platform.mockReturnValue("win32");
    osMock.arch.mockReturnValue("x64");

    mockedCore.getInput.mockImplementation((name: string) => {
      switch (name) {
        case "version":
          return "1.0.0";
        case "token":
          return "fake-token";
        default:
          return "";
      }
    });
    mockedExec.exec.mockResolvedValue(0);
    mockedFs.existsSync.mockReturnValue(true);
  });

  afterEach(() => {
    Object.defineProperty(process, "platform", { value: originalPlatform });

    const osMock = jest.requireMock("node:os") as {
      platform: jest.Mock;
      arch: jest.Mock;
    };
    osMock.platform.mockReturnValue("linux");
    osMock.arch.mockReturnValue("x64");
  });

  it("uses extractZip and skips chmod on windows", async () => {
    mockedTc.find.mockReturnValue("");
    setupChecksumMock("abc123", "sley_Windows_x86_64.zip");
    mockedTc.extractZip.mockResolvedValue("/tmp/extracted");
    mockedTc.cacheDir.mockResolvedValue("/cached/sley/1.0.0/x86_64");

    await setup();

    expect(mockedTc.downloadTool).toHaveBeenCalledWith(
      "https://github.com/indaco/sley/releases/download/v1.0.0/sley_Windows_x86_64.zip",
    );
    expect(mockedTc.extractZip).toHaveBeenCalledWith("/tmp/archive.tar.gz");
    expect(mockedTc.extractTar).not.toHaveBeenCalled();
    // chmod should not be called on Windows
    expect(mockedExec.exec).not.toHaveBeenCalledWith(
      "chmod",
      expect.anything(),
    );
  });
});
