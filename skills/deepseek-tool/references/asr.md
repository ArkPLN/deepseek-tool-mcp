# 语音识别（deepseek_asr）

把音频文件转写为文字，语种自动识别。

## 入参

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `fileBase64` | string | 是 | 音频文件 base64 编码，支持 data URL 前缀，解码后上限 8 MiB |
| `fileName` | string | 是 | 文件名，最长 255 个字符，必须保留扩展名，例如 `speech.wav`、`speech.opus` |

音频要求：16 位 PCM WAV 或 Ogg Opus，单次最长 120 秒。常见扩展名映射为 `wav` / `wave` 对应 `audio/wav`，`opus` / `ogg` / `oga` 对应 `audio/ogg`。

## 返回

- 文本内容为 `转写完成（音频约 N 秒）：` 加转写文本
- 结构化内容为 `{ request_id, text, duration_ms }`，时长单位为毫秒

## 使用建议

1. 调用前检查体积与时长，超限先压缩、裁剪或分段
2. 文件名扩展名错误会导致服务端解析失败，优先使用原始文件名
3. 转写结果需要核对同音字与专有名词，长音频建议分段转写后拼接
