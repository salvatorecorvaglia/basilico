import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { prepare, stage } from "./release-assets.mjs";

const version = "1.3.2";
const commit = "a".repeat(40);
const assets = {
  "darwin-aarch64": "mac.app.tar.gz",
  "darwin-x86_64": "mac.app.tar.gz",
  "linux-x86_64": "linux-x64.AppImage",
  "linux-aarch64": "linux-arm64.AppImage",
  "windows-x86_64": "windows.msi",
};

function fixture(t) {
  const parent = mkdtempSync(join(tmpdir(), "basilico-release-test-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  return {
    parent,
    output: join(parent, "release-assets"),
    prepare(directory) {
      return prepare({ directory, version, commit, repository: "owner/repo" });
    },
  };
}

test("prepares a complete unsigned release without an updater feed", (t) => {
  const { parent, output, prepare: publish } = fixture(t);
  for (const [platform, filename] of Object.entries(assets)) {
    const source = join(parent, filename);
    writeFileSync(source, platform);
    stage({
      paths: [source],
      output,
      platform,
      version,
      commit,
      signed: false,
    });
    if (platform === "darwin-aarch64")
      assert.throws(() => publish(output), /ENOENT/);
  }
  const published = publish(output);
  assert.equal(published.length, Object.keys(assets).length);
  assert.throws(() => readFileSync(join(output, "latest.json")), /ENOENT/);
  const checksums = readFileSync(join(output, "SHA256SUMS"), "utf8");
  assert.deepEqual(
    checksums
      .trimEnd()
      .split("\n")
      .map((line) => line.slice(66)),
    published,
  );

  const path = join(output, "manifest-windows-x86_64.json");
  const manifest = JSON.parse(readFileSync(path, "utf8"));
  writeFileSync(path, JSON.stringify({ ...manifest, signed: true }));
  assert.throws(() => publish(output), /Inconsistent updater signing/);
});

test("rejects missing signatures and changed artifacts", (t) => {
  const { parent, output, prepare: publish } = fixture(t);
  for (const [platform, filename] of Object.entries(assets)) {
    const source = join(parent, filename);
    writeFileSync(source, platform);
    assert.throws(
      () =>
        stage({
          paths: [source],
          output,
          platform,
          version,
          commit,
          signed: true,
        }),
      /Missing signed updater/,
    );
    stage({
      paths: [source],
      output,
      platform,
      version,
      commit,
      signed: false,
    });
  }
  writeFileSync(join(output, assets["windows-x86_64"]), "changed");
  assert.throws(() => publish(output), /Invalid artifact/);
});

test("verifies a complete signed feed and rejects a tampered signature", {
  skip: spawnSync("minisign", ["-v"]).error?.code === "ENOENT",
}, (t) => {
  const { parent } = fixture(t);
  const key = join(parent, "signing.pub");
  const secret = join(parent, "signing.key");
  execFileSync("minisign", ["-GW", "-p", key, "-s", secret]);
  const publicKey = readFileSync(key).toString("base64");
  for (const tampered of [false, true]) {
    const output = join(parent, tampered ? "tampered" : "valid");
    for (const [platform, filename] of Object.entries(assets)) {
      const source = join(parent, filename);
      writeFileSync(source, platform);
      execFileSync("minisign", [
        "-Sm",
        source,
        "-s",
        secret,
        "-x",
        `${source}.sig`,
      ]);
      const signature = readFileSync(`${source}.sig`).toString("base64");
      writeFileSync(
        `${source}.sig`,
        tampered ? Buffer.from("invalid").toString("base64") : signature,
      );
      stage({
        paths: [source],
        output,
        platform,
        version,
        commit,
        signed: true,
      });
    }
    const makeFeed = () =>
      prepare({
        directory: output,
        version,
        commit,
        repository: "owner/repo",
        publicKey,
      });
    if (tampered) {
      assert.throws(makeFeed);
    } else {
      assert.ok(makeFeed().includes("latest.json"));
      const feed = JSON.parse(
        readFileSync(join(output, "latest.json"), "utf8"),
      );
      for (const platform of Object.keys(assets))
        assert.ok(feed.platforms[platform]);
    }
  }
});
