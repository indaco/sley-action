import * as github from "@actions/github";
import { resolveVersion } from "../src/version.js";

jest.mock("@actions/core");
jest.mock("@actions/github");

const mockedGithub = github as jest.Mocked<typeof github>;

function mockOctokit(tagName: string) {
  const getLatestRelease = jest.fn().mockResolvedValue({
    data: { tag_name: tagName },
  });
  mockedGithub.getOctokit.mockReturnValue({
    rest: {
      repos: { getLatestRelease },
    },
  } as unknown as ReturnType<typeof github.getOctokit>);
  return getLatestRelease;
}

describe("resolveVersion", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('resolves "latest" to the latest GitHub release', async () => {
    mockOctokit("v1.5.0");

    const version = await resolveVersion("latest", "fake-token");
    expect(version).toBe("1.5.0");
    expect(mockedGithub.getOctokit).toHaveBeenCalledWith("fake-token");
  });

  it("resolves empty string as latest", async () => {
    mockOctokit("v2.0.0");

    const version = await resolveVersion("", "fake-token");
    expect(version).toBe("2.0.0");
  });

  it("returns exact version as-is", async () => {
    const version = await resolveVersion("1.2.3", "fake-token");
    expect(version).toBe("1.2.3");
    expect(mockedGithub.getOctokit).not.toHaveBeenCalled();
  });

  it('strips leading "v" from exact version', async () => {
    const version = await resolveVersion("v1.2.3", "fake-token");
    expect(version).toBe("1.2.3");
    expect(mockedGithub.getOctokit).not.toHaveBeenCalled();
  });

  it("trims whitespace", async () => {
    const version = await resolveVersion("  1.0.0  ", "fake-token");
    expect(version).toBe("1.0.0");
  });

  it("accepts semver with pre-release", async () => {
    const version = await resolveVersion("1.0.0-beta.1", "fake-token");
    expect(version).toBe("1.0.0-beta.1");
  });

  it("accepts semver with build metadata", async () => {
    const version = await resolveVersion("1.0.0+build.123", "fake-token");
    expect(version).toBe("1.0.0+build.123");
  });

  it("throws on invalid version string", async () => {
    await expect(resolveVersion("not-a-version", "fake-token")).rejects.toThrow(
      'Invalid version: "not-a-version". Expected "latest" or a semver like "1.2.3"',
    );
  });

  it("throws on partial version", async () => {
    await expect(resolveVersion("1.2", "fake-token")).rejects.toThrow(
      'Invalid version: "1.2"',
    );
  });
});
