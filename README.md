<div align="center">

<img src="docs/assets/logo.png" width="96" alt="Lume" />

<h1>Lume</h1>

<p><strong>A quiet light for your words.</strong></p>

<p>
  A local-first desktop Markdown &amp; code editor built with <strong>Tauri 2</strong>, <strong>Rust</strong>, and <strong>Vue 3</strong> —<br />
  combining Typora-style WYSIWYG writing, Liquid Glass aesthetics, and fast native performance.
</p>

<p>
  <a href="https://github.com/sh3yee/lume/releases/latest">
    <img src="https://img.shields.io/github/v/release/sh3yee/lume?style=flat&label=release&color=f59e0b&labelColor=1f2328" alt="Latest Release" />
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat&labelColor=1f2328" alt="Platforms" />
  <img src="https://img.shields.io/badge/built%20with-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20Vue%203-0f766e?style=flat&labelColor=1f2328" alt="Tech Stack" />
  <a href="LICENSE.md">
    <img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-64748b?style=flat&labelColor=1f2328" alt="License" />
  </a>
</p>

<p>
  <strong>English</strong> &nbsp;·&nbsp; <a href="README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="https://github.com/sh3yee/lume/releases/latest"><strong>Download</strong></a> &nbsp;·&nbsp;
  <a href="#highlights">Highlights</a> &nbsp;·&nbsp;
  <a href="#interface-preview">Preview</a> &nbsp;·&nbsp;
  <a href="#code-editing--themes">Code &amp; Themes</a> &nbsp;·&nbsp;
  <a href="#markdown-support">Markdown</a> &nbsp;·&nbsp;
  <a href="#keyboard-shortcuts">Shortcuts</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a> &nbsp;·&nbsp;
  <a href="docs/markdown-guide.md">Guide</a>
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lume-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/lume-light.png" />
  <img src="docs/assets/lume-light.png" alt="Lume workspace preview" width="100%" />
</picture>

<sub><i>Automatically adapts to your GitHub theme. Local-first, account-free, and plain files on disk.</i></sub>

</div>

<br />

## Highlights

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Focused WYSIWYG Writing</h3>
      <p>
        Write directly on a clean, full-bleed paper canvas. Format effortlessly with Markdown shortcuts, a contextual selection toolbar, slash-free natural typing, and in-place editing for links, footnotes, formulas, tables, and inline HTML.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>Liquid Glass &amp; Standard UI</h3>
      <p>
        Switch freely between <strong>Standard</strong> and <strong>Liquid Glass</strong> interface styles independently of Light, Dark, or System themes — featuring frosted floating sidebars, outline islands, concentric menus, and adaptive glass controls.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Dedicated Code Mode &amp; 10 Themes</h3>
      <p>
        Open and edit 20+ code and plain-text formats with syntax highlighting, folding, multi-cursor editing, regex search, and large-file mode. Includes <strong>10 paired Light/Dark syntax themes</strong> with full 13-token semantic coloring.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>Local Workspace &amp; Built-in Git</h3>
      <p>
        Treat any folder as a workspace with native OS file watching, customizable directory exclusions, elastic multi-tab compression, autosave, and crash recovery. Manage Git repos end-to-end: clone, diff, commit, branch, resolve conflicts, and auto-push.
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Fast, Lean &amp; Tunable</h3>
      <p>
        Built on Tauri 2 + Rust with lazy-loaded modules, incremental editor caching, viewport-deferred code blocks and images, native filesystem events, Windows minimized low-memory mode, and an optional Windows hardware acceleration toggle.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>Images, Export &amp; Auto-Updates</h3>
      <p>
        Paste screenshots, drag local images, resize visually, manage relative asset folders, or batch-localize remote images. Export to styled/clean HTML, PNG, or PDF, and stay up to date with signed in-app updates.
      </p>
    </td>
  </tr>
</table>

<br />

## Interface Preview

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/lume-light.png" alt="Lume Light Theme with Liquid Glass" />
      <br />
      <sub><strong>Light · Liquid Glass</strong> — Clean paper canvas, frosted floating sidebar &amp; live outline</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/lume-dark.png" alt="Lume Dark Theme with Liquid Glass" />
      <br />
      <sub><strong>Dark · Liquid Glass</strong> — Low-glare neutral dark canvas with translucent floating panels</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/lume-code.png" alt="Lume Code Editor Mode" />
      <br />
      <sub><strong>Code Editor Mode</strong> — 13-token semantic highlighting, folding, line numbers &amp; live statistics</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/lume-preferences.png" alt="Lume Preferences and 10 Paired Code Themes" />
      <br />
      <sub><strong>Preferences &amp; Code Themes</strong> — Grouped settings with 10 paired palettes &amp; live syntax preview</sub>
    </td>
  </tr>
</table>

<br />

## Code Editing & Themes

Open common source and config files directly alongside your Markdown notes — **TypeScript, JavaScript, Rust, Python, Go, Java, C/C++, HTML, CSS, SCSS, Vue, JSON, YAML, TOML, SQL, XML, Shell, PowerShell, Dockerfile**, and plain text.

- **Smart editing**: Line numbers, code folding, bracket matching, auto-close pairs, active line highlight, whitespace rendering, multi-cursor editing, line move/comment shortcuts, regex find & replace, LF/CRLF switching, and automatic lightweight **Large File Mode**.
- **Consistent 13-token semantic highlighting**: Applied uniformly across Markdown code blocks, Code Editor Mode, and HTML/PDF export, with an option to **keep dark code blocks in light mode**.

| Theme | Aesthetic | Theme | Aesthetic |
| :--- | :--- | :--- | :--- |
| **One Pro** | Classic balanced *(Default)* | **GitHub** | Crisp high contrast |
| **Apple Xcode** | Native Apple feel | **Rosé Pine** | Warm ink & paper |
| **Catppuccin** | Soft pastel tones | **Nord** | Arctic cool blue |
| **Tokyo Night** | Modern neon dusk | **Dracula** | Vivid contrast |
| **Vitesse** | Minimal & airy | **Gruvbox** | Retro warm paper |

*Every preset ships with carefully tuned Light and Dark pairs plus an interactive swatch grid & live TypeScript preview under **Preferences → Code**.*

<br />

## Markdown Support

See the full [Markdown Guide](docs/markdown-guide.md) for syntax examples and editor interactions.

| Category | Capabilities |
| :--- | :--- |
| **Core Formatting** | Headings, bold, italic, strikethrough, inline code, blockquotes, nested lists, and horizontal rules |
| **Tables & Tasks** | Visual table insertion, row/column editing, column alignment, and interactive task checkboxes (Standard & Liquid Glass) |
| **Links & Footnotes** | Inline and reference links, heading anchor jumps, and clickable footnotes |
| **Code Blocks** | Language picker, 10 paired syntax themes, live highlighting, and one-click copy |
| **Math & Diagrams** | Inline & block LaTeX equations (KaTeX) and live `mermaid` diagram blocks |
| **Document Structure** | YAML Front Matter cards and standalone `[toc]` clickable table of contents |
| **GitHub Callouts** | Styled `NOTE`, `TIP`, `IMPORTANT`, `WARNING`, and `CAUTION` alert blocks |
| **Extended Inline** | `==Highlight==`, `H~2~O` subscript, and `X^2^` superscript *(enabled by default; toggleable in Preferences)* |
| **Emoji & Auto-links** | Emoji shortcode completion and automatic plain URL detection |
| **HTML & Media** | Supported inline HTML, HTML blocks, SVG, audio, video, and iframe embeds with in-place HTML editing |

<br />

## Workspace, Git, Images & Export

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Workspace &amp; Tabs</strong>
      <ul>
        <li>Open any local folder; create, rename, move, and delete files in-app.</li>
        <li>Native OS filesystem watcher with customizable excluded folders (always ignores <code>.git</code>).</li>
        <li>Four-tier elastic multi-tab bar keeps the active tab readable and auto-names new drafts (<code>new 1</code>, <code>new 2</code>).</li>
        <li>Autosave, session recovery, single-instance file opening, and external conflict resolution.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <strong>Built-in Git Workflow</strong>
      <ul>
        <li>Clone repositories directly from the Command Palette.</li>
        <li>Inspect file diffs, stage &amp; commit changes, switch branches, browse commit history, and restore files.</li>
        <li>Fetch &amp; merge remote updates with per-hunk conflict resolution.</li>
        <li>Manual push or configurable scheduled auto-push <em>(requires system Git)</em>.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Images &amp; Assets</strong>
      <ul>
        <li>Insert local images, paste screenshots, drag &amp; drop files, or embed URLs.</li>
        <li>Visual drag-to-resize, scale presets, alignment controls, alt/title editing.</li>
        <li>Copy to custom relative asset folders, batch copy/move, or download remote images locally.</li>
        <li>Optional external uploader and per-document YAML rules.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <strong>Export &amp; Updates</strong>
      <ul>
        <li>Export documents (including unsaved edits) as <strong>Styled HTML</strong>, <strong>Unstyled HTML</strong>, <strong>PNG</strong>, or <strong>PDF</strong> via system print (<kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd>). See <a href="docs/markdown-guide.md#files-and-export">export details</a>.</li>
        <li>Signed in-app updates under <strong>Preferences → About</strong> with release notes preview and session preservation on restart.</li>
        <li>Windows-only <strong>Hardware Acceleration</strong> toggle under <strong>Preferences → General</strong> to balance smoothness vs. memory.</li>
      </ul>
    </td>
  </tr>
</table>

<br />

## Installation & Getting Started

Download the latest installer from [**GitHub Releases**](https://github.com/sh3yee/lume/releases/latest):

| Platform | Installers | In-App Auto-Update |
| :--- | :--- | :---: |
| **Windows** *(x64)* | NSIS Installer (`.exe`) · MSI (`.msi`) | NSIS |
| **macOS** *(Apple Silicon & Intel)* | DMG (`.dmg`) | Yes |
| **Linux** *(x64)* | AppImage · DEB · RPM | AppImage |

1. **Install & Launch** — Open Lume, then open a Markdown/code file or choose a local folder as your workspace.
2. **Write & Navigate** — Write in WYSIWYG mode, jump across headings via the right outline, or press <kbd>Ctrl</kbd>+<kbd>P</kbd> for the Command Palette.
3. **Make It Yours** — Open **Preferences** (<kbd>Ctrl</kbd>+<kbd>,</kbd>) to switch between Standard and Liquid Glass styles, pick a code theme, or tune typography and shortcuts.

<br />

## Keyboard Shortcuts

Default bindings for Windows / Linux (use <kbd>Cmd</kbd> instead of <kbd>Ctrl</kbd> on macOS). Customize any application shortcut under **Preferences → Shortcuts**.

| Action | Shortcut | Action | Shortcut |
| :--- | :--- | :--- | :--- |
| New document | <kbd>Ctrl</kbd> + <kbd>T</kbd> | Command palette | <kbd>Ctrl</kbd> + <kbd>P</kbd> |
| Open file | <kbd>Ctrl</kbd> + <kbd>O</kbd> | Preferences | <kbd>Ctrl</kbd> + <kbd>,</kbd> |
| Save / Save As | <kbd>Ctrl</kbd> + <kbd>S</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | Toggle file sidebar | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>E</kbd> |
| Close document | <kbd>Ctrl</kbd> + <kbd>W</kbd> | Toggle outline & stats | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> |
| Export document | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>E</kbd> | Change language mode | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> |
| Find & replace | <kbd>Ctrl</kbd> + <kbd>F</kbd> | Insert image | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>I</kbd> |

*Focus Mode can be toggled via the Command Palette or bound to a custom shortcut.*

<br />

## Tech Stack & Development

| Layer | Technologies |
| :--- | :--- |
| **Desktop & Core** | [Tauri 2](https://tauri.app/) · Rust · Native FS Watcher (`notify`) · Signed Updater |
| **Frontend & UI** | Vue 3 · TypeScript · CSS Design Tokens · WebGL Liquid Glass Bridge |
| **Editors & Rendering** | Milkdown (ProseMirror) · CodeMirror 6 · Shiki · KaTeX · Mermaid |

Want to build from source or contribute? Check the [Development Guide](docs/development.md) and [Product Roadmap](docs/roadmap.md), or [open an issue](https://github.com/sh3yee/lume/issues) to share feedback.

<br />

## License

> [!NOTE]
> Lume is a source-available project licensed under the [**PolyForm Noncommercial License 1.0.0**](LICENSE.md).
> Noncommercial use, modification, and redistribution are permitted under its terms. Commercial use requires a separate license from the author.

<br />

<div align="center">
  <sub><strong>Lume</strong> · A quiet light for your words.</sub>
</div>
