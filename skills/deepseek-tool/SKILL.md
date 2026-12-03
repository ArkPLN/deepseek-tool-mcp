---
name: deepseek-tool
description: DeepSeek 工具集合，提供实时网页检索、单页抓取、文档图片 OCR、文字转语音 TTS、音频转写 ASR。需要联网搜索实时信息、读取页面正文、解析 PDF Word PowerPoint 图片文字、生成语音、转写音频时使用。
---

# DeepSeek Tool

本 Skill 将 MCP 服务 `deepseek-tool-mcp` 的初始化配置与能力调用方式封装为智能体指令。

## 何时使用

- 需要实时信息、新闻、资料检索时，使用 `deepseek_web_search`
- 已知页面地址，需要正文内容时，使用 `deepseek_web_fetch`
- 需要解析 PDF、Word、PowerPoint、图片中的文字时，使用 `deepseek_ocr`
- 需要把文字合成为语音时，使用 `deepseek_tts`
- 需要把音频转写为文字时，使用 `deepseek_asr`

## 初始化配置

1. 申请密钥，地址为 https://platform.deepseek.com/
2. 设置环境变量：
   - `DEEPSEEK_API_KEY`：必填，格式为 `sk-...`
   - `DEEPSEEK_BASE_URL`：选填，默认为 `https://api.deepseek.com`，可指向兼容代理
   - `TRANSPORT`：选填，`stdio` 或 `http`，默认为 `stdio`
   - `PORT` / `HOST` / `MCP_PATH`：仅 `http` 模式使用，默认 `127.0.0.1:3000/mcp`
3. 本地开发可把变量写入 `.env`，已存在的环境变量优先级更高，不会被 `.env` 覆盖
4. 完整客户端配置片段见 `references/mcp-config.md`

MCP 服务缺少 `DEEPSEEK_API_KEY` 时全部工具返回指引错误，需要先完成配置再调用。

## 工具选择

| MCP 工具 | 用途 | 详情 |
| --- | --- | --- |
| `deepseek_web_search` | 按关键字检索实时网页，返回标题、链接、摘要 | `references/web-search.md` |
| `deepseek_web_fetch` | 抓取单个网页，返回 Markdown 正文 | `references/web-fetch.md` |
| `deepseek_ocr` | 识别文档与图片文字，按页返回结果 | `references/ocr.md` |
| `deepseek_tts` | 文字合成语音，返回完整音频 | `references/tts.md` |
| `deepseek_asr` | 音频转写为文字，自动识别语种 | `references/asr.md` |

## 调用约束

- OCR 与 ASR 入参为 `fileBase64`（支持 data URL 前缀）加 `fileName`（必须保留扩展名）
- TTS 返回 MCP 音频内容（`audio/wav` 或 `audio/pcm`），文本过长时先分段再多次调用
- 网页抓取正文上限 12000 字符，OCR 单页展示上限 8000 字符，超长内容需要告知用户已被截断
- 文件来源不可靠时先提示风险，再执行识别或转写
- 不要在对话中输出完整密钥，不要把密钥写入 Skill 文件或日志
