import { z } from 'zod';
import axios from 'axios';
import type { CallToolResult } from '@modelcontextprotocol/server';
import type { toolConfig } from '../../types/tool';
import {
  TTS_BODY_MAX_BYTES,
  TTS_TIMEOUT_MS,
  authHeaders,
  errorResult,
  formatAxiosError,
  getEndpoints,
  missingKeyResult,
} from '../client';

const ttsInput = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'text 不能为空')
    .describe('要朗读的文本，不能为空。计费字符上限 10000（汉字算 2 个字符，其余算 1 个）。'),
  voice_id: z.enum(['stella', 'tide']).default('stella').describe('音色：stella 为女声（默认），tide 为男声。'),
  format: z.enum(['wav', 'pcm']).default('wav').describe('返回格式：wav（默认）或 24kHz 16 位单声道原始 PCM。'),
  filter_markdown: z.boolean().default(true).describe('朗读前是否去掉 Markdown 格式，默认 true。'),
});

const ttsToolConfig: toolConfig = {
  title: 'DeepSeek TTS',
  description: '把文字合成为自然语音，一次调用返回完整音频，支持男女两种音色。',
  inputSchema: ttsInput,
};

function countBillableChars(text: string): number {
  let count = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    count += code > 255 ? 2 : 1;
  }
  return count;
}

const ttsCallback = async (args: z.infer<typeof ttsInput>): Promise<CallToolResult> => {
  const { baseUrl, apiKey } = getEndpoints();
  if (!apiKey) return missingKeyResult();
  const billable = countBillableChars(args.text);
  if (billable > 10_000) {
    return errorResult(`TTS 文本过长，计费字符为 ${billable}，上限为 10000（汉字算 2 个字符，其余算 1 个）。`);
  }
  const payload = {
    text: args.text,
    voice_id: args.voice_id,
    format: args.format,
    filter_markdown: args.filter_markdown,
  };
  if (Buffer.byteLength(JSON.stringify(payload), 'utf8') > TTS_BODY_MAX_BYTES) {
    return errorResult(`TTS 请求体超过 64 KiB 上限，请缩短文本后重试。`);
  }
  try {
    const response = await axios.post(`${baseUrl}/v1/tools/tts`, payload, {
      headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' },
      timeout: TTS_TIMEOUT_MS,
      responseType: 'arraybuffer',
    });
    const audio = Buffer.from(response.data as ArrayBuffer);
    if (audio.length === 0) {
      return errorResult('TTS 返回了空音频。');
    }
    const mimeType = args.format === 'pcm' ? 'audio/pcm' : 'audio/wav';
    return {
      content: [
        { type: 'audio', data: audio.toString('base64'), mimeType },
        {
          type: 'text',
          text: `语音合成完成，音色 ${args.voice_id}，格式 ${args.format}，计费字符约 ${billable}，音频 ${audio.length} 字节。`,
        },
      ],
    };
  } catch (error) {
    return errorResult(`TTS 失败，${formatAxiosError(error)}`);
  }
};

export { ttsToolConfig, ttsCallback };
