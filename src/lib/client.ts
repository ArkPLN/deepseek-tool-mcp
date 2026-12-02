import axios from 'axios';
import type { CallToolResult } from '@modelcontextprotocol/server';
import { getConfig } from './config';

export const JSON_TIMEOUT_MS = 60_000;
export const OCR_TIMEOUT_MS = 190_000;
export const ASR_TIMEOUT_MS = 600_000;
export const TTS_TIMEOUT_MS = 120_000;

export const OCR_MAX_BYTES = 100 * 1024 * 1024;
export const ASR_MAX_BYTES = 8 * 1024 * 1024;
export const TTS_BODY_MAX_BYTES = 64 * 1024;

export function authHeaders(apiKey: string): Record<string, string> {
  return { Authorization: `Bearer ${apiKey}` };
}

export function missingKeyResult(): CallToolResult {
  return {
    content: [
      {
        type: 'text',
        text: '缺少 DEEPSEEK_API_KEY。请设置环境变量 DEEPSEEK_API_KEY 后重试。',
      },
    ],
    isError: true,
  };
}

export function errorResult(text: string): CallToolResult {
  return {
    content: [{ type: 'text', text }],
    isError: true,
  };
}

// 将 axios 错误转换为可读文本，并给出对应处理建议。
export function formatAxiosError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data as { error?: { message?: string; code?: string } } | undefined;
    const message = data?.error?.message ?? error.message;
    switch (status) {
      case 400:
        return `请求不合法（400）：${message}。请检查传入参数。`;
      case 401:
        return `鉴权失败（401）：${message}。请检查 DEEPSEEK_API_KEY 是否正确。`;
      case 402:
        return `账号余额不足（402）：${message}。请先充值后重试。`;
      case 403:
        return `请求被安全策略拒绝（403）：${message}。请更换目标后重试。`;
      case 404:
        return `目标不可用（404）：${message}。请检查目标地址后重试。`;
      case 408:
        return `请求超时（408）：${message}。等待后重试。`;
      case 413:
        return `请求体过大（413）：${message}。请缩小文件后重试。`;
      case 429:
        return `触发限速（429）：${message}。等待后重试。`;
      case 500:
      case 502:
      case 503:
        return `服务端暂时不可用（${status}）：${message}。稍后重试。`;
      case 504:
        return `下游请求超时（504）：${message}。等待后重试。`;
      default:
        return status ? `请求失败（${status}）：${message}` : `请求失败：${message}`;
    }
  }
  return `请求失败：${String(error)}`;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  wav: 'audio/wav',
  wave: 'audio/wav',
  opus: 'audio/ogg',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
};

export function guessMimeType(fileName: string, fallback: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return fallback;
  const ext = fileName.slice(dot + 1).toLowerCase();
  return MIME_BY_EXTENSION[ext] ?? fallback;
}

// 接受纯 base64 或 data URL 形式，解码并做体积上限检查。
export function decodeBase64File(base64: string, maxBytes: number, label: string): Buffer {
  const comma = base64.indexOf(',');
  const payload = comma >= 0 && base64.slice(0, comma).includes('base64') ? base64.slice(comma + 1) : base64;
  const compact = payload.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact) || compact.length === 0) {
    throw new Error(`${label} 不是合法的 base64 字符串。`);
  }
  const buffer = Buffer.from(compact, 'base64');
  if (buffer.length === 0) {
    throw new Error(`${label} 解码后为空。`);
  }
  if (buffer.length > maxBytes) {
    throw new Error(`${label} 为 ${buffer.length} 字节，超过上限 ${maxBytes} 字节。`);
  }
  return buffer;
}

export function getEndpoints(): { baseUrl: string; apiKey: string | undefined } {
  const config = getConfig();
  return { baseUrl: config.DEEPSEEK_BASE_URL, apiKey: config.DEEPSEEK_API_KEY };
}
