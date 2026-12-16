<div align="center">

<img src="docs/assets/logo.png" width="96" alt="Lume" />

<h1>Lume</h1>

<p><strong>为文字留一束安静的光。</strong></p>

<p>
  基于 <strong>Tauri 2</strong>、<strong>Rust</strong> 与 <strong>Vue 3</strong> 打造的本地优先桌面 Markdown 与代码编辑器 ——<br />
  融合 Typora 式所见即所得写作、液态玻璃界面美学与轻量流畅的原生体验。
</p>

<p>
  <a href="https://github.com/sh3yee/lume/releases/latest">
    <img src="https://img.shields.io/github/v/release/sh3yee/lume?style=flat&label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC&color=f59e0b&labelColor=1f2328" alt="最新版本" />
  </a>
  <img src="https://img.shields.io/badge/%E5%B9%B3%E5%8F%B0-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat&labelColor=1f2328" alt="支持平台" />
  <img src="https://img.shields.io/badge/%E6%8A%80%E6%9C%AF%E6%A0%88-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20Vue%203-0f766e?style=flat&labelColor=1f2328" alt="技术栈" />
  <a href="LICENSE.md">
    <img src="https://img.shields.io/badge/%E8%AE%B8%E5%8F%AF%E8%AF%81-PolyForm%20Noncommercial%201.0.0-64748b?style=flat&labelColor=1f2328" alt="许可证" />
  </a>
</p>

<p>
  <a href="README.md">English</a> &nbsp;·&nbsp; <strong>简体中文</strong>
</p>

<p>
  <a href="https://github.com/sh3yee/lume/releases/latest"><strong>立即下载</strong></a> &nbsp;·&nbsp;
  <a href="#核心亮点">核心亮点</a> &nbsp;·&nbsp;
  <a href="#界面预览">界面预览</a> &nbsp;·&nbsp;
  <a href="#代码编辑与高亮主题">代码与主题</a> &nbsp;·&nbsp;
  <a href="#markdown-支持">Markdown</a> &nbsp;·&nbsp;
  <a href="#常用快捷键">快捷键</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">更新日志</a> &nbsp;·&nbsp;
  <a href="docs/markdown-guide.zh-CN.md">操作指南</a>
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lume-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/lume-light.png" />
  <img src="docs/assets/lume-light.png" alt="Lume 界面预览" width="100%" />
</picture>

<sub><i>随你的 GitHub 明暗主题自动切换预览 · 本地文件直读写 · 无需账号即可长期写作</i></sub>

</div>

<br />

## 核心亮点

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>专注所见即所得写作</h3>
      <p>
        在通栏纸面画布上直接编辑排版后的正文。支持 Markdown 快捷输入、选区浮动工具栏与右键菜单，链接、脚注、数学公式、表格和行内 HTML 均可就地平滑编辑。
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>液态玻璃与标准双样式</h3>
      <p>
        「<strong>标准</strong>」与「<strong>液态玻璃</strong>」界面样式独立于浅色 / 深色 / 跟随系统主题自由切换；配备悬浮磨砂侧栏与大纲浮岛、同心圆角菜单及自适应液态玻璃控件。
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>代码编辑模式与 10 套主题</h3>
      <p>
        直接打开并编辑 20+ 种代码与纯文本文件，提供语法高亮、折叠、多光标、正则查找替换与大文件模式；内置 <strong>10 套深浅自动配对高亮主题</strong>与全语义 13 色位配色。
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>本地工作区与内置 Git</h3>
      <p>
        打开文件夹即工作区，支持系统原生文件监听、自定义排除目录、多标签弹性压缩、自动保存与会话恢复；内置完整 Git 工作流，涵盖克隆、差异、提交、分支、冲突解决与定时推送。
      </p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>轻快流畅与内存可控</h3>
      <p>
        基于 Tauri 2 + Rust 原生内核，具备异步按需加载、编辑器热路径增量缓存、代码块与图片视口懒加载、Windows 最小化低内存回收，以及可选的 Windows 硬件加速开关。
      </p>
    </td>
    <td width="50%" valign="top">
      <h3>图片管理、导出与在线更新</h3>
      <p>
        支持截图粘贴、拖放插入、拖拽缩放、相对路径资产目录与远程图片本地化；支持导出带/无样式 HTML、PNG 与 PDF，并内置签名校验的应用内在线更新。
      </p>
    </td>
  </tr>
</table>

<br />

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/lume-light.png" alt="Lume 浅色液态玻璃主题" />
      <br />
      <sub><strong>浅色 · 液态玻璃</strong> — 澄净纸面画布、悬浮磨砂侧栏与实时大纲浮岛</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/lume-dark.png" alt="Lume 深色液态玻璃主题" />
      <br />
      <sub><strong>深色 · 液态玻璃</strong> — 柔和低眩光中性暗色，搭配通透悬浮面板</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/lume-code.png" alt="Lume 代码编辑模式" />
      <br />
      <sub><strong>代码编辑模式</strong> — 全语义 13 色位高亮、代码折叠、行号与实时文档统计</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/lume-preferences.png" alt="Lume 偏好设置与 10 套代码主题" />
      <br />
      <sub><strong>偏好设置与代码主题</strong> — 苹果风格分组卡片、10 套深浅配对色板与实时预览</sub>
    </td>
  </tr>
</table>

<br />

## 代码编辑与高亮主题

除 Markdown 外，Lume 可直接打开和编辑常见代码与配置文件：**TypeScript、JavaScript、Rust、Python、Go、Java、C/C++、HTML、CSS、SCSS、Vue、JSON、YAML、TOML、SQL、XML、Shell、PowerShell、Dockerfile** 及纯文本。

- **专业编辑能力**：行号显示、代码折叠、括号匹配、自动闭合括号引号、当前行高亮、空白符可视化、多光标编辑、行移动与注释切换、正则查找替换、LF/CRLF 换行符切换，超大文件自动进入轻量**大文件模式**。
- **统一全语义高亮**：13 色位语义高亮统一应用于 Markdown 代码块、代码编辑模式与 HTML/PDF 导出，并支持「**浅色模式下保持深色代码块**」。

| 主题名称 | 风格特点 | 主题名称 | 风格特点 |
| :--- | :--- | :--- | :--- |
| **One Pro** | 经典平衡 *（默认）* | **GitHub** | 清晰高对比 |
| **Apple Xcode** | 苹果原生 | **Rosé Pine** | 暖调纸墨 |
| **Catppuccin** | 柔和粉彩 | **Nord** | 北欧冷蓝 |
| **Tokyo Night** | 现代霓虹 | **Dracula** | 鲜明高对比 |
| **Vitesse** | 极简清透 | **Gruvbox** | 复古暖纸 |

*每套主题均内置深浅双配色方案，可在「**偏好设置 → 代码编辑**」通过色板网格与实时 TypeScript 代码预览一键切换。*

<br />

## Markdown 支持

完整语法示例与交互细节请参阅 [Markdown 语法与操作指南](docs/markdown-guide.zh-CN.md)。

| 类别 | 支持能力 |
| :--- | :--- |
| **日常排版** | 标题、粗体、斜体、删除线、行内代码、引用、嵌套列表与分割线 |
| **表格与任务** | 可视化插入表格、增删行列与列对齐；任务列表复选框自适应标准与液态玻璃样式 |
| **链接与脚注** | 行内链接与引用式链接、标题锚点跳转、可点击脚注定义与引用 |
| **代码块** | 语言选择器、10 套深浅高亮主题、实时语法高亮与一键复制 |
| **公式与图表** | LaTeX 行内与块级公式（KaTeX）、`mermaid` 流程图/时序图等实时渲染与源码编辑 |
| **文档结构** | YAML Front Matter 卡片编辑；独立一行输入 `[toc]` 生成可点击标题目录 |
| **提示块** | GitHub 风格 `NOTE`、`TIP`、`IMPORTANT`、`WARNING`、`CAUTION` 提示卡片 |
| **扩展行内格式** | 支持 `==高亮==`、`H~2~O` 下标与 `X^2^` 上标 *（默认开启，可在设置中按需开关）* |
| **表情与自动链接** | Emoji 短代码补全与纯文本网址自动识别 |
| **HTML 与媒体** | 支持范围内的行内 HTML、HTML 块、SVG、音频、视频与 iframe 嵌入，可就地编辑源码 |

<br />

## 工作区、Git、图片与导出

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>工作区与多标签</strong>
      <ul>
        <li>打开本地文件夹作为工作区，应用内新建、重命名、移动和删除文件或目录。</li>
        <li>采用操作系统原生文件监听并支持自定义排除目录（始终忽略 <code>.git</code>）。</li>
        <li>四档弹性压缩多标签栏，保持当前标签清晰可读；新建空白文档自动按 <code>new 1</code>、<code>new 2</code> 递增命名。</li>
        <li>自动保存、本地会话恢复、单实例文件打开与外部修改冲突处理。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <strong>内置 Git 版本管理</strong>
      <ul>
        <li>通过命令面板直接克隆远程仓库。</li>
        <li>查看文件差异、暂存与提交改动、切换分支、浏览提交历史并恢复历史文件。</li>
        <li>获取并合并远程更新，遇到冲突可逐文件、逐冲突块处理或中止合并。</li>
        <li>支持手动推送与可配置间隔的定时自动推送<em>（需系统已安装 Git）</em>。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>图片与本地资源</strong>
      <ul>
        <li>本地插入、剪贴板粘贴截图、拖放图片文件或直接使用图片网址。</li>
        <li>可视化拖拽缩放、预设比例、对齐方式以及替代文字/标题编辑。</li>
        <li>复制到指定相对资源目录、批量复制/移动图片，或一键下载网络图片到本地。</li>
        <li>支持按需配置外部上传程序，以及通过 YAML 为单篇文档指定图片规则。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <strong>多格式导出与在线更新</strong>
      <ul>
        <li>按 <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd> 将当前文档（含未保存内容）导出为<strong>带样式 HTML</strong>、<strong>无样式 HTML</strong>、<strong>PNG</strong> 或 <strong>PDF</strong>，详见<a href="docs/markdown-guide.zh-CN.md#文件与导出">导出说明</a>。</li>
        <li>「<strong>偏好设置 → 关于</strong>」内置签名校验在线更新，下载进度与更新说明清晰可见，重启后自动恢复编辑会话。</li>
        <li>Windows 端可在「<strong>偏好设置 → 常规</strong>」按需开关<strong>硬件加速</strong>，在动画流畅度与低内存之间自由权衡。</li>
      </ul>
    </td>
  </tr>
</table>

<br />

## 下载与快速开始

前往 [**GitHub Releases**](https://github.com/sh3yee/lume/releases/latest) 下载适合你系统的安装包：

| 平台 | 安装包格式 | 应用内更新 |
| :--- | :--- | :---: |
| **Windows** *(x64)* | NSIS 安装程序（`.exe`）· MSI（`.msi`） | NSIS |
| **macOS** *(Apple Silicon / Intel)* | DMG 镜像（`.dmg`） | 支持 |
| **Linux** *(x64)* | AppImage · DEB · RPM | AppImage |

1. **安装并启动** — 打开 Lume，直接打开 Markdown / 代码文件，或选择本地文件夹作为工作区。
2. **沉浸写作与导航** — 在默认所见即所得画布中开始写作，通过右侧大纲跳转章节，或按 <kbd>Ctrl</kbd>+<kbd>P</kbd> 呼出命令面板。
3. **定制你的写作空间** — 按 <kbd>Ctrl</kbd>+<kbd>,</kbd> 打开偏好设置，自由切换标准 / 液态玻璃界面、代码高亮主题、字体排版与快捷键。

<br />

## 常用快捷键

以下为 Windows / Linux 默认绑定（macOS 请将 <kbd>Ctrl</kbd> 替换为 <kbd>Cmd</kbd>）。所有应用快捷键均可在「**偏好设置 → 快捷键**」自定义。

| 操作 | 快捷键 | 操作 | 快捷键 |
| :--- | :--- | :--- | :--- |
| 新建文档 | <kbd>Ctrl</kbd> + <kbd>T</kbd> | 命令面板 | <kbd>Ctrl</kbd> + <kbd>P</kbd> |
| 打开文件 | <kbd>Ctrl</kbd> + <kbd>O</kbd> | 偏好设置 | <kbd>Ctrl</kbd> + <kbd>,</kbd> |
| 保存 / 另存为 | <kbd>Ctrl</kbd> + <kbd>S</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> | 切换文件栏 | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>E</kbd> |
| 关闭当前文档 | <kbd>Ctrl</kbd> + <kbd>W</kbd> | 切换大纲与统计 | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> |
| 导出文档 | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>E</kbd> | 更改语言模式 | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>P</kbd> |
| 查找与替换 | <kbd>Ctrl</kbd> + <kbd>F</kbd> | 插入图片 | <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>I</kbd> |

*专注模式可通过命令面板随时切换，也可在设置中自行绑定快捷键。*

<br />

## 技术栈与参与开发

| 层级 | 核心技术 |
| :--- | :--- |
| **桌面与原生内核** | [Tauri 2](https://tauri.app/) · Rust · 原生文件监听（`notify`）· 签名在线更新 |
| **前端与界面架构** | Vue 3 · TypeScript · CSS Design Tokens · WebGL 液态玻璃桥接 |
| **编辑与渲染引擎** | Milkdown (ProseMirror) · CodeMirror 6 · Shiki · KaTeX · Mermaid |

如需从源码构建或参与贡献，请参阅 [开发说明](docs/development.zh-CN.md) 与 [产品路线图](docs/roadmap.zh-CN.md)；遇到问题或有建议欢迎 [提交 Issue](https://github.com/sh3yee/lume/issues)。

<br />

## 许可证

> [!NOTE]
> Lume 是一款采用 [**PolyForm Noncommercial License 1.0.0**](LICENSE.md) 的源码可见项目。
> 允许在许可证条款下进行非商业使用、修改与分发；商业用途需联系作者另行授权。

<br />

<div align="center">
  <sub><strong>Lume</strong> · 为文字留一束安静的光。</sub>
</div>
