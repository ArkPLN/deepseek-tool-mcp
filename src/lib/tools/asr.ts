import { z } from 'zod';
import axios from 'axios';
import type { CallToolResult } from '@modelcontextprotocol/server';
import type { toolConfig } from '../../types/tool';
import {
  ASR_MAX_BYTES,
  ASR_TIMEOUT_MS,
  authHeaders,
  decodeBase64File,
  errorResult,
  formatAxiosError,
  getEndpoints,
  guessMimeType,
  missingKeyResult,
} from '../client';

const asrInput = z.object({
  fileBase64: z.string().min(1, 'fileBase64 不能为空').describe('音频文件的 base64 编码，支持 data URL 前缀。'),
  fileName: z
    .string()
    .trim()
    .min(1, 'fileName 不能为空')
    .max(255, 'fileName 最长 255 个字符')
    .describe('文件名，需保留扩展名，例如 speech.wav、speech.opus。'),
});

const asrOutput = z.object({
  request_id: z.string().describe('请求 ID'),
  text: z.string().describe('转写文本'),
  duration_ms: z.number().describe('音频时长，单位为毫秒'),
});

const asrToolConfig: toolConfig = {
  title: 'DeepSeek ASR',
  description:
    '把音频文件转写为文字。支持 16 位 PCM WAV 或 Ogg Opus，单次最大 8 MiB、最长 120 秒，语种自动识别。',
  inputSchema: asrInput,
  outputSchema: asrOutput,
};

const asrCallback = async (args: z.infer<typeof asrInput>): Promise<CallToolResult> => {
  const { baseUrl, apiKey } = getEndpoints();
  if (!apiKey) return missingKeyResult();
  let buffer: Buffer;
  try {
    buffer = decodeBase64File(args.fileBase64, ASR_MAX_BYTES, 'ASR 文件');
  } catch (error) {
    return errorResult(`ASR 参数错误，${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(buffer)], { type: guessMimeType(args.fileName, 'audio/wav') }),
      args.fileName,
    );
    const response = await axios.post(`${baseUrl}/v1/tools/asr`, form, {
      headers: { ...authHeaders(apiKey) },
      timeout: ASR_TIMEOUT_MS,
      maxBodyLength: ASR_MAX_BYTES,
    });
    const data = response.data as { request_id?: unknown; text?: unknown; duration_ms?: unknown };
    const text = typeof data?.text === 'string' ? data.text : '';
    const seconds =
      typeof data?.duration_ms === 'number' ? (data.duration_ms / 1000).toFixed(1) : '未知';
    const result: CallToolResult = {
      content: [{ type: 'text', text: `转写完成（音频约 ${seconds} 秒）：\n\n${text}` }],
    };
    const parsed = asrOutput.safeParse(data);
    if (parsed.success) {
      result.structuredContent = parsed.data;
    }
    return result;
  } catch (error) {
    return errorResult(`ASR 失败，${formatAxiosError(error)}`);
  }
};

export { asrToolConfig, asrCallback };
