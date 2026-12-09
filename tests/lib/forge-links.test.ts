import { describe, expect, it } from "vitest";
import {
  getCommitUrl,
  getFileBlameUrl,
  parseRemoteUrl,
} from "../../src/lib/forge-links";

describe("forge-links", () => {
  describe("parseRemoteUrl", () => {
    it("should parse GitHub SSH URLs", () => {
      const parsed = parseRemoteUrl(
        "git@github.com:salvatorecorvaglia/basilico.git",
      );
      expect(parsed).toEqual({
        provider: "github",
        owner: "salvatorecorvaglia",
        repo: "basilico",
        webBaseUrl: "https://github.com/salvatorecorvaglia/basilico",
        host: "github.com",
      });
    });

    it("should parse GitHub HTTPS URLs", () => {
      const parsed = parseRemoteUrl(
        "https://github.com/salvatorecorvaglia/basilico",
      );
      expect(parsed).toEqual({
        provider: "github",
        owner: "salvatorecorvaglia",
        repo: "basilico",
        webBaseUrl: "https://github.com/salvatorecorvaglia/basilico",
        host: "github.com",
      });
    });

    it("should parse GitLab SSH URLs", () => {
      const parsed = parseRemoteUrl("git@gitlab.com:org/project.git");
      expect(parsed).toEqual({
        provider: "gitlab",
        owner: "org",
        repo: "project",
        webBaseUrl: "https://gitlab.com/org/project",
        host: "gitlab.com",
      });
    });

    it("should return null for empty or invalid remote URLs", () => {
      expect(parseRemoteUrl("")).toBeNull();
      expect(parseRemoteUrl("invalid-remote-url")).toBeNull();
    });
  });

  describe("getCommitUrl", () => {
    it("should generate proper GitHub commit URL", () => {
      const url = getCommitUrl(
        "git@github.com:salvatorecorvaglia/basilico.git",
        "abc1234",
      );
      expect(url).toBe(
        "https://github.com/salvatorecorvaglia/basilico/commit/abc1234",
      );
    });

    it("should generate proper GitLab commit URL", () => {
      const url = getCommitUrl("git@gitlab.com:org/project.git", "abc1234");
      expect(url).toBe("https://gitlab.com/org/project/-/commit/abc1234");
    });
  });
});

describe("forge-links — hosts that are not github.com", () => {
  it("classifies a self-hosted GitLab as gitlab, not github", () => {
    const parsed = parseRemoteUrl("git@gitlab.company.internal:team/api.git");
    expect(parsed?.provider).toBe("gitlab");
    expect(
      getCommitUrl("git@gitlab.company.internal:team/api.git", "abc1234"),
    ).toBe("https://gitlab.company.internal/team/api/-/commit/abc1234");
  });

  it("classifies an unrecognised forge as generic rather than github", () => {
    // Previously every unknown host fell through to "github", so a Gitea
    // instance was treated as a GitHub repository throughout the app.
    const parsed = parseRemoteUrl("https://git.example.org/team/api.git");
    expect(parsed?.provider).toBe("generic");
    expect(parsed?.host).toBe("git.example.org");
  });

  it("does not treat a host merely containing 'github' as github.com", () => {
    const parsed = parseRemoteUrl("https://github.evil.example/owner/repo");
    expect(parsed?.provider).toBe("generic");
  });
});

describe("forge host classification and encoding", () => {
  it("matches the forge name as a host label, not a substring", () => {
    // `includes` classified any host with the name anywhere in it. Matching
    // labels means a host merely containing the word no longer inherits that
    // provider's URL shapes.
    expect(
      parseRemoteUrl("https://not-bitbucket.example.com/o/r")?.provider,
    ).toBe("generic");
    expect(parseRemoteUrl("https://mygitlab-mirror.com/o/r")?.provider).toBe(
      "generic",
    );

    // A host that really does carry the label is still that forge, and cannot
    // be told apart from a legitimate self-hosted instance by hostname alone —
    // which is why the CI-status call is separately hard-gated on github.com
    // rather than relying on this classification.
    expect(parseRemoteUrl("https://gitlab.evil.com/o/r")?.provider).toBe(
      "gitlab",
    );
  });

  it("still recognises a self-hosted instance", () => {
    expect(parseRemoteUrl("https://gitlab.company.com/o/r")?.provider).toBe(
      "gitlab",
    );
    expect(parseRemoteUrl("https://bitbucket.company.com/o/r")?.provider).toBe(
      "bitbucket",
    );
  });

  it("encodes the ref in a blame URL, like getBranchUrl already did", () => {
    const url = getFileBlameUrl(
      "https://github.com/o/r.git",
      "feature/a?b#c",
      "src/main.rs",
      12,
    );
    // The ref must not introduce a query or fragment of its own.
    expect(url).toContain("feature%2Fa%3Fb%23c");
    expect(url?.endsWith("#L12")).toBe(true);
  });
});
