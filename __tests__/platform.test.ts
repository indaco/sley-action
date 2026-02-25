import * as os from "node:os";
import {
  getPlatformInfo,
  getArchiveName,
  getDownloadUrl,
  getChecksumUrl,
} from "../src/platform.js";

jest.mock("node:os");

const mockedOs = os as jest.Mocked<typeof os>;

describe("getPlatformInfo", () => {
  it("maps linux x64 correctly", () => {
    mockedOs.platform.mockReturnValue("linux");
    mockedOs.arch.mockReturnValue("x64");

    const info = getPlatformInfo();
    expect(info.os).toBe("Linux");
    expect(info.arch).toBe("x86_64");
    expect(info.archiveExt).toBe("tar.gz");
  });

  it("maps darwin arm64 correctly", () => {
    mockedOs.platform.mockReturnValue("darwin");
    mockedOs.arch.mockReturnValue("arm64");

    const info = getPlatformInfo();
    expect(info.os).toBe("Darwin");
    expect(info.arch).toBe("arm64");
    expect(info.archiveExt).toBe("tar.gz");
  });

  it("maps windows x64 correctly", () => {
    mockedOs.platform.mockReturnValue("win32");
    mockedOs.arch.mockReturnValue("x64");

    const info = getPlatformInfo();
    expect(info.os).toBe("Windows");
    expect(info.arch).toBe("x86_64");
    expect(info.archiveExt).toBe("zip");
  });

  it("throws on unsupported platform", () => {
    mockedOs.platform.mockReturnValue("freebsd" as NodeJS.Platform);
    mockedOs.arch.mockReturnValue("x64");

    expect(() => getPlatformInfo()).toThrow("Unsupported platform: freebsd");
  });

  it("throws on unsupported architecture", () => {
    mockedOs.platform.mockReturnValue("linux");
    mockedOs.arch.mockReturnValue("s390x");

    expect(() => getPlatformInfo()).toThrow("Unsupported architecture: s390x");
  });
});

describe("getArchiveName", () => {
  it("builds tar.gz name for linux", () => {
    expect(
      getArchiveName({ os: "Linux", arch: "x86_64", archiveExt: "tar.gz" }),
    ).toBe("sley_Linux_x86_64.tar.gz");
  });

  it("builds zip name for windows", () => {
    expect(
      getArchiveName({ os: "Windows", arch: "x86_64", archiveExt: "zip" }),
    ).toBe("sley_Windows_x86_64.zip");
  });
});

describe("getDownloadUrl", () => {
  it("builds correct tar.gz URL for linux amd64", () => {
    const url = getDownloadUrl("1.2.3", {
      os: "Linux",
      arch: "x86_64",
      archiveExt: "tar.gz",
    });
    expect(url).toBe(
      "https://github.com/indaco/sley/releases/download/v1.2.3/sley_Linux_x86_64.tar.gz",
    );
  });

  it("builds correct zip URL for windows", () => {
    const url = getDownloadUrl("2.0.0", {
      os: "Windows",
      arch: "x86_64",
      archiveExt: "zip",
    });
    expect(url).toBe(
      "https://github.com/indaco/sley/releases/download/v2.0.0/sley_Windows_x86_64.zip",
    );
  });

  it("builds correct URL for darwin arm64", () => {
    const url = getDownloadUrl("1.0.0", {
      os: "Darwin",
      arch: "arm64",
      archiveExt: "tar.gz",
    });
    expect(url).toBe(
      "https://github.com/indaco/sley/releases/download/v1.0.0/sley_Darwin_arm64.tar.gz",
    );
  });
});

describe("getChecksumUrl", () => {
  it("builds correct checksum URL", () => {
    expect(getChecksumUrl("1.2.3")).toBe(
      "https://github.com/indaco/sley/releases/download/v1.2.3/sley_1.2.3_checksums.txt",
    );
  });
});
