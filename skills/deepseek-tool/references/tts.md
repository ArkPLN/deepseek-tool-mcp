# 语音合成（deepseek_tts）

把文字合成为自然语音，一次调用返回完整音频。

## 入参

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `text` | string | 是 | 待朗读文本，计费字符上限 10000（汉字算 2 个字符，其余算 1 个），请求体整体上限 64 KiB |
| `voice_id` | string | 否 | `stella` 女声（默认）或 `tide` 男声 |
| `format` | string | 否 | `wav`（默认）或 `pcm`（24kHz 16 位单声道原始 PCM） |
| `filter_markdown` | boolean | 否 | 朗读前是否去掉 Markdown 格式，默认为 true |

## 返回

- 第一个内容为音频：`wav` 对应 `audio/wav`，`pcm` 对应 `audio/pcm`
- 第二个内容为文本说明，包含音色、格式、计费字符数、音频字节数
- 空音频返回错误 `TTS 返回了空音频。`

## 使用建议

1. 调用前估算计费字符，超长文本按段落拆分为多次调用
2. 输入含 Markdown 时保持 `filter_markdown` 为 true，避免读出格式符号
3. 需要男声明确传入 `voice_id: tide`，否则默认为女声
