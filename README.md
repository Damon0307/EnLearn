# EnLearn — 软件工程师跨国研发英语工作台

专为软件开发工程师打造的个人英语学习与词库管理网站，聚焦**软件开发协作（Code Review / 架构讨论 / 线上排障）**与**跨国项目进度同步（Daily Standup / 敏捷排期 / Slack & 邮件异步沟通）**。

## 核心特性

1. **内置 1,230+ 高频研发词库与 3,710+ 场景双语例句**
   - 覆盖 12 大研发专题（**嵌入式 UI 与 HMI**、**智能家电与控制**、项目进度与站会、代码评审与协作、跨国会议与沟通、系统架构、排障与故障、后端数据、云原生运维、前端产品、核心动词、技术逻辑表达）。
   - 每个词条均包含：**美式音标 (US IPA)**、**通用释义 + 研发职场专属释义**、**高频工程固定搭配**、**语域与中式英语避坑提示**，以及**至少 3 个真实工作场景例句**。
2. **美式英语 (`en-US`) 单词与整句朗读**
   - 单词优先播放美式真人词典音频（`-us.mp3`），短语与场景例句无缝调用系统优选美式英语语音，支持 `1.0x 会议常速` 与 `0.8x 慢速跟读` 一键切换。
3. **DeepSeek AI 实时查词与本地永久缓存**
   - 查询内置词库以外的新词或行话时，自动调用 `deepseek-chat` 生成符合研发语境的结构化词卡，并自动缓存至本机数据库。
4. **本地存储 (`IndexedDB`) + 家里/公司双电脑智能同步 & 增量导入规范**
   - 支持一键收藏生词、标记掌握状态（`待学习` / `强化中` / `已掌握`）、打场景标签及记录**国外同事真实原话笔记**。
   - 提供 `.json` 同步包导出与**智能增量合并导入（Smart Merge）**，支持导出 `.md` 讲义与 `.csv` 表格。
   - 提供**严格词条格式校验**、**一键导出全量已有词目防重清单**，详见 [词条导入规范 (docs/VOCAB_IMPORT_SPEC.md)](docs/VOCAB_IMPORT_SPEC.md) 与 [全量已有词目表 (docs/existing_words_index.txt)](docs/existing_words_index.txt)。
   - 也可通过命令行增量合入内置词库：
     - `npm run export:wordlist`：重新导出全量已有词目清单（`.txt` 与 `.json`）。
     - `npm run import:vocab -- <new-words.json> [--dry-run]`：严格校验、去重并合入 `src/data/seedWords.json`。
5. **会前挖空闪卡速刷 (Cloze Flashcards)**
   - 支持针对个人生词本或任意研发专题进行例句挖空主动输出训练，揭晓答案自动朗读美音。

## 在家里电脑与公司电脑快速启动

### 1. 拉取代码（需安装 Git 与 Node.js LTS 18+）

```bash
git clone https://github.com/Damon0307/EnLearn.git
cd EnLearn
```

### 2. 一键启动（推荐）

- **Windows**：双击 `start.bat`（或在终端执行 `.\start.bat`）
- **macOS / Linux**：在终端执行 `./start.sh`

脚本会自动检测 Node.js 环境、首次自动安装依赖，并启动服务打开浏览器。

### 3. 手动启动

```bash
npm install
npm run dev
```

启动后访问终端中显示的本地地址即可使用。

### 配置 DeepSeek 接口（任选其一）

- **方式 A（网页内配置）**：启动后点击右上角 **「DeepSeek」** 按钮填入 API Key，密钥仅保存在本机浏览器本地。
- **方式 B（环境变量配置）**：复制 `.env.example` 为 `.env.local` 并填入 `DEEPSEEK_API_KEY=sk-...`。
