# EnLearn 完整词条导入规范（VOCAB_IMPORT_SPEC）

为了保证后续增量导入的新词汇与内置词库保持同等质量（**不仅有单词本身，还必须包含美式音标、完整释义、常用搭配及至少 3 个真实情景双语例句**），请严格按照本规范准备导入文件。

---

## 一、导入前必做：获取全量已有词目表防重

本仓库已自动导出一份**最新全量词目清单**（每次通过 `npm run import:vocab` 合入新词时会自动刷新）：

- 纯文本防重表（推荐发给 AI / `diff` 查重）：[`docs/existing_words_index.txt`](existing_words_index.txt)
- JSON 结构化索引（含词性、分类与释义摘要）：[`docs/existing_words_index.json`](existing_words_index.json)

也可以随时在网页右上角 **「导入 / 导出」→「导出全量已有词目清单」** 一键下载最新 `.txt` / `.json` 文件，或点击 **「下载导入模板 (.json)」** 直接基于模板扩写。

---

## 二、标准 JSON 字段规范（`WordEntry[]`）

导入文件必须是一个 **JSON 数组**（UTF-8 编码，后缀 `.json`），数组中的每个对象必须满足以下字段要求：

| 字段名 | 类型 | 是否必填 | 校验规则与质量标准 |
| :--- | :--- | :--- | :--- |
| `term` | `string` | **必填** | 标准英文单词、短语或缩写（如 `"heat pump"`、`"descaling"`、`"framebuffer"`） |
| `normalizedTerm` | `string` | 推荐（CLI 必填） | 全小写去首尾空格的唯一索引键（用于自动查重，如 `"heat pump"`） |
| `phonetic` | `string` | **必填** | 标准**美式英语 (US) IPA** 音标，必须以 `/` 开头和结尾（如 `"/hiːt pʌmp/"`） |
| `pos` | `string` | **必填** | 词性标注（如 `"n."`、`"v."`、`"adj."`、`"phr. v."`、`"abbr."`） |
| `category` | `string` | **必填** | 完整词卡建议使用下方 25 个专业或生活场景分类；另有 3 个内置速查分类 |
| `generalMeaning` | `string` | **必填** | 简明准确的通用中文释义 |
| `techMeaning` | `string` | **必填** | 日常词为常用场景含义（可与通用释义一致），专业词保留工程语境 |
| `usages` | `string[]` | **必填** | 高频固定搭配数组，**CLI 要求 ≥ 3 条**（网页端最低拦截线 ≥ 2 条），建议附简明中文解释 |
| `usageNote` | `string` | **CLI 必填** | 语域语气、易混概念对比（如 `ghosting` vs `burn-in`）、或中式英语升级建议 |
| `pronunciationAlert` | `string` | 可选 | 当该词为中国工程师高频易读错词时填写美音提醒（如重音、静音字母） |
| `examples` | `object[]` | **必填** | **至少 3 条**符合类别的真实情景双语例句，每条均须包含非空 `scenario`、`en`、`zh` |

### `examples[]` 子对象字段要求
- `scenario`：**必填**，建议使用统一三大研发协作场景标签：
  1. `"项目进度与站会 (Standup & Progress)"`
  2. `"代码评审与技术讨论 (Code Review & Tech)"`
  3. `"跨国异步沟通 (Slack & Email)"`
- `en`：**必填**（长度 > 10 字符），地道美式工程口语/书面语，**必须自然包含目标词或其屈折变形**，且不可与已有词库例句重复。
- `zh`：**必填**（长度 > 2 字符），自然准确的中文翻译。

---

## 三、合法 `category` 分类 ID 对照表（12 类专业 + 13 类日常）

| `category` ID | 页面显示名称 | 适用范围 |
| :--- | :--- | :--- |
| `embedded-ui` | 嵌入式 UI 与 HMI | 帧缓冲、渲染管线、触控屏幕、Qt/LVGL、RTOS、点亮调试 |
| `home-appliances` | 智能家电与控制 | 咖啡机、洗衣机、热泵烘干机、厨电温控、传感器与家电安规 |
| `project-progress` | 项目进度与站会 | 敏捷排期、里程碑、阻塞项汇报与发版节奏 |
| `code-review` | 代码评审与协作 | PR 评审意见、重构、技术债与版本控制协作 |
| `cross-team-comms` | 跨国会议与沟通 | Slack/邮件高频短语、需求对齐与委婉沟通 |
| `system-architecture` | 系统架构与分布式 | 高并发、可扩展性、微服务、缓存与一致性设计 |
| `debugging-incident` | 排障测试与线上故障 | Bug 复现、On-call 应急响应、复盘与自动化测试 |
| `backend-data` | 后端接口与数据库 | 接口契约、鉴权加密、事务索引与数据迁移 |
| `devops-cloud` | 云原生与部署运维 | CI/CD 流水线、容器集群、灰度发布与监控配额 |
| `frontend-product` | 前端工程与产品交互 | 渲染性能、交互体验、设计走查与验收标准 |
| `engineering-verbs` | 研发高频核心动词 | 编码实现、调用解析、数据处理与方案推进动词 |
| `analytical-nuance` | 技术讨论与逻辑表达 | 方案对比、粒度评估、边界条件与严谨语气词 |

| `daily-core` | 核心日常词 | 生活中最常用的动词、形容词与基本表达 |
| `daily-time` | 时间与安排 | 日期、频率、预约和日常计划 |
| `daily-home` | 居家生活 | 住处、家具、家务和邻里生活 |
| `daily-food` | 饮食与餐厅 | 一日三餐、食材、餐厅点餐 |
| `daily-shopping` | 购物消费 | 挑选、价格、尺码与退换货 |
| `daily-transport` | 交通出行 | 公交、火车、机场、问路与行李 |
| `daily-social` | 人际社交 | 亲友、邀请、道歉、对话 |
| `daily-health` | 健康与就医 | 常见身体感受、看诊及表达需求 |
| `daily-feelings` | 情绪与感受 | 表达心情、压力与个人感受 |
| `daily-money` | 支付与金钱 | 现金、卡、预算与结账 |
| `daily-weather` | 天气与环境 | 天气、温度、季节和户外生活 |
| `daily-services` | 旅行与生活服务 | 电话、包裹、住宿、网络与设施 |
| `daily-learning` | 学习与表达 | 学习习惯、提问、解释和选择 |

日常分类请使用贴合真实生活的 scenario（如居家生活、购物、餐饮、旅行），**无需套用研发三大场景**。不得为了增加词汇量填入空壳条目或模板例句。

内置通用速查词的 3 个额外分类为 `daily-reference-basic`、`daily-reference-common` 与 `daily-reference-extended`。这些卡片仅用于基础识记；补充完整词卡时可沿用同一个 normalizedTerm，系统优先加载完整词卡而不是生成重复词目。请不要将速查卡的简化结构当作完整词条导入规范。

---

## 四、质量红线 Checklist

1. **严禁空壳词条**：只给单词不给音标、双层释义或 3 条场景例句的 JSON 对象会被导入器和校验脚本直接拒绝。
2. **严禁模板水句**：不允许出现 `"Let's discuss <term> in the meeting."` 等千篇一律的套话例句，每条英文例句须结合该词真实工程含义（如硬件温控、UI 渲染、产线安规、PR 评审）。
3. **增量防重**：生成前务必对照 `docs/existing_words_index.txt` 剔除已存在的 `normalizedTerm`；英文例句也不得重复。
4. **JSON 合法性**：字符串内部如有双引号必须转义为 `\"`，结尾不可留多余逗号。

---

## 五、标准示例（可直接复制作为模板）

```json
[
  {
    "term": "heat pump",
    "normalizedTerm": "heat pump",
    "phonetic": "/hiːt pʌmp/",
    "pos": "n.",
    "category": "home-appliances",
    "generalMeaning": "热泵（低耗能搬运热量的制冷/制热装置）",
    "techMeaning": "热泵循环系统（广泛应用于高端烘干机、热水器及暖通空调，通过压缩机搬运余热替代纯电加热管，大幅降低功耗并需精细控制启停保护与化霜逻辑）",
    "usages": [
      "heat pump tumble dryer (热泵式烘干机)",
      "heat pump defrost cycle control (热泵除霜周期控制策略)",
      "compressor delay protection for heat pump (热泵压缩机延时启停保护)"
    ],
    "usageNote": "欧洲及北美能效新规下烘干机与采暖设备的核心卖点词，软件 UI 常需区分纯电加热（resistive）与热泵（heat pump）两种功耗估算和提示文案。",
    "examples": [
      {
        "scenario": "项目进度与站会 (Standup & Progress)",
        "en": "I updated the dryer's remaining-time estimator to reflect the heat pump's slower warm-up curve in cold garages.",
        "zh": "我更新了烘干机的剩余时间预估算法，以匹配热泵在低温车库环境下更慢的升温曲线。"
      },
      {
        "scenario": "代码评审与技术讨论 (Code Review & Tech)",
        "en": "Enforce a minimum three-minute off-time before restarting the heat pump compressor to protect refrigerant pressure.",
        "zh": "重启热泵压缩机前务必强制保留至少三分钟停机间隔，以保护冷媒压力平衡。"
      },
      {
        "scenario": "跨国异步沟通 (Slack & Email)",
        "en": "Marketing wants an eco-savings badge explaining why the heat pump cycle runs longer while using half the energy.",
        "zh": "市场团队希望加一个节能徽章说明：为什么热泵模式耗时更长却只消耗一半电量。"
      }
    ]
  }
]
```

---

## 六、一键让 DeepSeek / AI 生成合规词条的 Prompt 模板

复制以下提示词发给 DeepSeek（同时附上 `docs/existing_words_index.txt` 中的词目列表）：

```text
你是一位拥有多年经验的美国嵌入式 UI 与智能家电研发工程师及双语英语教练。
请为我的 EnLearn 英语词典新增 <N> 个「<主题，例如：空气净化器与扫地机器人 / 蓝牙协议 / 电机控制>」领域的高频核心英文词条。

要求：
1. 必须输出纯合法 JSON 数组（不要加 markdown 说明废话），严格遵循字段：
   term, normalizedTerm（全小写）, phonetic（/开头的标准美音IPA）, pos,
   category（只能从 embedded-ui | home-appliances | project-progress | code-review | cross-team-comms | system-architecture | debugging-incident | backend-data | devops-cloud | frontend-product | engineering-verbs | analytical-nuance 中选择）,
   generalMeaning, techMeaning（结合研发/嵌入式/家电工程语境）,
   usages（3条高频搭配数组，附简明中文说明）,
   usageNote（1句语域/区分/避坑提示）,
   pronunciationAlert（可选，仅中国开发者高频易读错词填写）,
   examples（3条对象数组，scenario 分别固定为：
     "项目进度与站会 (Standup & Progress)"
     "代码评审与技术讨论 (Code Review & Tech)"
     "跨国异步沟通 (Slack & Email)"
     每条含地道英文 en 和自然中文 zh，en 必须自然包含该词或其变形）。
2. 禁止生成模板套话，每条例句必须真实贴合研发站会、代码/硬件评审或跨国 Slack/邮件。
3. 严禁与以下已有词目重复（请自动跳过）：
<在此粘贴 docs/existing_words_index.txt 中「一、按字母顺序排列的全量词目」>
```

---

## 七、两种导入方式

### 方式 A：网页端直接导入（零命令行，适合单机临时扩充）
1. 启动 EnLearn 后点击右上角 **「导入 / 导出」**。
2. 保持勾选 **「自动跳过已有重复词条（增量防重）」** 和 **「导入完整词条包时仅扩充词库（不自动全部加入生词本）」**。
3. 点击 **「选择 .json / .txt 文件导入」** 选中你的 `.json` 文件。
   - 校验通过：新增词条会立即存入本地 `IndexedDB` 并可在查词与「千词题库」中立刻搜到，同时可随 JSON 同步包带到另一台电脑。
   - 校验失败：弹窗会明确列出缺少的字段（如缺音标、少于 3 条场景例句等），防止劣质空壳数据污染词库。

### 方式 B：合入仓库内置词库（推荐！双电脑 `git pull` 永久共享）
1. 在项目根目录执行干跑校验（只检测不改文件）：
   ```bash
   npm run import:vocab -- ./my-new-words.json --dry-run
   ```
2. 校验无误后正式合入（会自动写入 `src/data/seedWords.json` （专业词）或 `src/data/everydayWords.json`（日常词），并重新生成全量索引 `docs/existing_words_index.txt` 与 `.json`）：
   ```bash
   npm run import:vocab -- ./my-new-words.json
   ```
3. 执行 `npm test && npm run build` 确认通过后即可提交推送，家里和公司电脑 `git pull` 同步。

> 如仅需重新导出已有词目清单，运行 `npm run export:wordlist` 即可。
