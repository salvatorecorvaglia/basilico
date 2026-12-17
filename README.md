<p align="center">
  <img src="resources/basilico.svg" alt="Basilico logo" width="96" height="96">
</p>

<p align="center">
  <a href="https://github.com/salvatorecorvaglia/basilico/releases/latest"><img src="https://img.shields.io/github/v/release/salvatorecorvaglia/basilico?label=release&style=flat-square&labelColor=14161b&color=397dbf" alt="Release"></a>
  <a href="https://github.com/salvatorecorvaglia/basilico/releases"><img src="https://img.shields.io/github/downloads/salvatorecorvaglia/basilico/total?label=downloads&style=flat-square&labelColor=14161b&color=449160" alt="Downloads"></a>
  <a href="https://github.com/salvatorecorvaglia/basilico"><img src="https://img.shields.io/github/stars/salvatorecorvaglia/basilico?label=stars&logo=github&logoColor=white&style=flat-square&labelColor=14161b&color=af7928" alt="Stars"></a>
  <a href="https://github.com/salvatorecorvaglia/basilico/commits/main"><img src="https://img.shields.io/github/last-commit/salvatorecorvaglia/basilico?label=last%20commit&style=flat-square&labelColor=14161b&color=c3437b" alt="Last commit"></a>
  <a href="https://github.com/salvatorecorvaglia/basilico/blob/main/LICENSE"><img src="https://img.shields.io/github/license/salvatorecorvaglia/basilico?label=license&style=flat-square&labelColor=14161b&color=6850d8" alt="License"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Windows-x64-397dbf?style=flat-square&labelColor=14161b" alt="Windows x64">
  <img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-c3437b?style=flat-square&labelColor=14161b&logo=apple&logoColor=white" alt="macOS Apple Silicon | Intel">
  <img src="https://img.shields.io/badge/Linux-x64%20%7C%20ARM64-af7928?style=flat-square&labelColor=14161b&logo=linux&logoColor=white" alt="Linux x64 | ARM64">
  <img src="https://img.shields.io/badge/built%20with-Rust%20%C2%B7%20Tauri%20%C2%B7%20React-6850d8?style=flat-square&labelColor=14161b" alt="Built with Rust · Tauri · React">
</p>

# Basilico

**Fast, modern and beautiful Git GUI client**

**Basilico** is designed to provide a premium, visually stunning desktop experience for managing Git repositories. By pairing a high-performance Rust backend powered by `libgit2` bindings with a modern, highly responsive React frontend, Basilico offers lightning-fast operations, rich repository visualizations, and robust safety guarantees.

---

## Features ✨

- **🚀 Push & Force-Push with Safety Guards**: Fetch, pull, and push against whichever remote your repository actually uses — `origin`, the remote your branch tracks, or a custom name — with dedicated right-click force-push options protected by danger confirmation dialogs and a `--force-with-lease` equivalent that refuses to overwrite commits pushed since your last fetch.
- **📊 Beautiful Commit Graph & Topology Filters**: Visualize your project's commit history, branches, and tags with a fluid, theme-aware interactive timeline and topology filters.
- **🔄 Visual Interactive Rebase & Autosquash**: Squash, fixup, drop, reorder commits, or perform autosquashes (`fixup!`/`squash!`) with inline summary editing.
- **🔔 Automated Application Updater & Toast**: Integrated app updater (`UpdaterToast` & Zustand store) providing real-time release notifications, download progress, and binary relaunching.
- **👁️ Gitignore-Aware Repository Watcher**: High-efficiency, `.gitignore`-aware backend file watcher (`git2::is_path_ignored`) that avoids file watch limit exhaustion.
- **💻 Centralized Monaco Editor Integration**: Optimized Monaco setup (`monaco-setup.ts`) featuring local worker loading, syntax language registration, and dynamic theme synchronization.
- **🩺 Git Doctor Diagnostics**: Perform full health checks on repository storage, loose objects, packfiles, and LFS usage — resolved correctly for linked worktrees and submodules — alongside `git gc`, `git fsck`, and dangling-commit recovery.
- **🔗 Forge Deep Links & Autolink Parsing**: Open commits, branches, lines, and issue references directly in GitHub, GitLab, and Bitbucket — including self-hosted instances — with a GitHub-compatible fallback for other forges such as Gitea, Forgejo, and Codeberg. Every outbound link, autolinked issue references included, passes through the same `https://`-only guard.
- **⚡ External IDE Integration & Keyboard Shortcuts**: Open repositories and files at the right line in external editors (VS Code, Cursor, WebStorm, IntelliJ IDEA, Sublime Text, and Xcode on macOS), customize keybindings (`CmdOrCtrl+Shift+P`, `CmdOrCtrl+,`, …), and navigate the commit and staging lists using Vim keybindings (`j`/`k`/`s`/`u`).
- **🧹 Merged Branch Sweeper**: Detect and safely clean up merged branches across your local and remote repositories.
- **📝 Granular Line-Level Staging**: Stage *and* unstage individual hunks or specific lines of code directly from unified or side-by-side diff views, with untracked files diffed like any other.
- **🔏 GPG Signature Verification & Hardened Git Operations**: Check commit authenticity directly in the application with hardened GPG and Git CLI subprocess workflows.
- **🔒 SSH Host Key Verification**: Detects rotated or mismatched SSH host keys against your `known_hosts` file before connecting, guarding against man-in-the-middle attacks.
- **🧭 Git Bisect Wizard**: Quickly locate buggy commits with an intuitive step-by-step bisect flow.
- **⚔️ Conflict Resolution Workflow & Reflog Inspector**: Resolve merge/rebase conflicts with a dedicated `ConflictBanner` and side-based resolution controls, and inspect detailed repository reflog histories in real-time.
- **🌳 Worktrees & Submodules Modals**: Full visual modals for listing, adding, removing, locking/unlocking with custom reasons, and inspecting Git worktrees and submodules.
- **📦 Stash Inspector**: Create, list, apply, pop, and inspect stashes with line-by-line diff support.
- **⚡ Virtualized Staging Area**: Renders staged and unstaged file lists with row virtualization to stay smooth even on repositories with large changesets.
- **📂 Multi-Repository Management**: Quickly switch between open repositories, or clone/initialize repositories straight from the dashboard.
- **⚙️ Integrated Settings & Tools**: Generate and manage SSH keys, configure GitHub Personal Access Tokens (PATs), opt-in to GitHub CI status checks, and launch external merge/diff tools.

---

## Getting Started 🚀

### Prerequisites

- Node.js and pnpm versions compatible with `package.json`
- A stable Rust toolchain, Git 2.23 or newer, and the platform build dependencies listed in the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

### Development Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/salvatorecorvaglia/basilico.git
   cd basilico
   ```

2. **Install frontend dependencies**:
   ```bash
   pnpm install
   ```

3. **Start the development server**:
   ```bash
   pnpm tauri dev
   ```
   This will run Vite in the background and open the Tauri application window with hot reloading and developer tools enabled.

---

## Contributing 🤝

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## Changelog 📜

Detailed release history and version changes can be found in [CHANGELOG.md](CHANGELOG.md).

## Security 🔐

If you discover a security vulnerability, please see our [Security Policy](SECURITY.md).

## License 📝

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.

## Author ✍️

[Salvatore Corvaglia](https://github.com/salvatorecorvaglia)
