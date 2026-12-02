import { z } from 'zod';
import axios from 'axios';
import type { CallToolResult } from '@modelcontextprotocol/server';
import type { toolConfig } from '../../types/tool';
import {
  OCR_MAX_BYTES,
  OCR_TIMEOUT_MS,
  authHeaders,
  decodeBase64File,
  errorResult,
  formatAxiosError,
  getEndpoints,
  guessMimeType,
  missingKeyResult,
} from '../client';

const OCR_PAGE_TEXT_LIMIT = 8_000;

const ocrInput = z.object({
  fileBase64: z.string().min(1, 'fileBase64 不能为空').describe('待识别文件的 base64 编码，支持 data URL 前缀。'),
  fileName: z
    .string()
    .trim()
    .min(1, 'fileName 不能为空')
    .max(255, 'fileName 最长 255 个字符')
    .describe('文件名，需保留扩展名，用于判断文件类型，例如 document.pdf、scan.png。'),
  purpose: z
    .enum(['text_recognition', 'rich_layout_recognition'])
    .default('text_recognition')
    .describe(
      'text_recognition：不含图片的 Word、PowerPoint 直接提取文字，其他文件逐页识别；rich_layout_recognition：所有文件都逐页识别。',
    ),
});

const ocrPage = z.object({
  index: z.number().describe('页码，从 0 开始'),
  text: z.string().describe('该页识别文本'),
  finish_reason: z.string().describe('stop 表示完整，length 表示该页文本不完整'),
});

const ocrOutput = z.object({
  id: z.string().describe('本次识别的 ID'),
  purpose: z.string().describe('请求中的 purpose'),
  page_count: z.number().describe('页数'),
  pages: z.array(ocrPage).describe('逐页识别结果'),
});

const ocrToolConfig: toolConfig = {
  title: 'DeepSeek OCR',
  description:
    '识别 PDF、Word、PowerPoint 文档或图片中的文字，按页返回识别结果。文件通过 base64 传入，不会存入 Files API。',
  inputSchema: ocrInput,
  outputSchema: ocrOutput,
};

const ocrCallback = async (args: z.infer<typeof ocrInput>): Promise<CallToolResult> => {
  const { baseUrl, apiKey } = getEndpoints();
  if (!apiKey) return missingKeyResult();
  let buffer: Buffer;
  try {
    buffer = decodeBase64File(args.fileBase64, OCR_MAX_BYTES, 'OCR 文件');
  } catch (error) {
    return errorResult(`OCR 参数错误，${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    const form = new FormData();
    form.append('purpose', args.purpose);
    form.append(
      'file',
      new Blob([new Uint8Array(buffer)], { type: guessMimeType(args.fileName, 'application/octet-stream') }),
      args.fileName,
    );
    const response = await axios.post(`${baseUrl}/v1/tools/ocr`, form, {
      headers: { ...authHeaders(apiKey) },
      timeout: OCR_TIMEOUT_MS,
      maxBodyLength: OCR_MAX_BYTES,
    });
    const data = response.data as {
      id?: unknown;
      purpose?: unknown;
      page_count?: unknown;
      pages?: Array<{ index?: unknown; text?: unknown; finish_reason?: unknown }>;
      usage?: unknown;
    };
    if (data && typeof data === 'object' && 'error' in data) {
      const message = (data as { error?: { message?: string } }).error?.message ?? '未知错误';
      return errorResult(`OCR 识别失败：${message}`);
    }
    const pages = Array.isArray(data?.pages) ? data.pages : [];
    const pageTexts = pages.map((page) => {
      const index = typeof page.index === 'number' ? page.index : -1;
      let text = typeof page.text === 'string' ? page.text : '';
      let incomplete = false;
      if (text.length > OCR_PAGE_TEXT_LIMIT) {
        text = text.slice(0, OCR_PAGE_TEXT_LIMIT);
        incomplete = true;
      }
      const unfinished = page.finish_reason === 'length' || incomplete;
      return `--- 第 ${index + 1} 页${unfinished ? '（文本不完整）' : ''} ---\n${text}`;
    });
    const text = `OCR 完成，共 ${pages.length} 页：\n\n${pageTexts.join('\n\n')}`;
    const result: CallToolResult = { content: [{ type: 'text', text }] };
    const parsed = ocrOutput.safeParse(data);
    if (parsed.success) {
      result.structuredContent = parsed.data;
    }
    return result;
  } catch (error) {
    return errorResult(`OCR 失败，${formatAxiosError(error)}`);
  }
};

export { ocrToolConfig, ocrCallback };
