import { z } from 'zod';
import axios from 'axios';
import type { CallToolResult } from '@modelcontextprotocol/server';
import type { toolConfig } from '../../types/tool';
import {
  JSON_TIMEOUT_MS,
  authHeaders,
  errorResult,
  formatAxiosError,
  getEndpoints,
  missingKeyResult,
} from '../client';

const FETCH_CONTENT_LIMIT = 12_000;

const webFetchInput = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'url 不能为空')
    .max(8192, 'url 最长 8192 个字符')
    .refine((value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    }, 'url 必须为含 host 的 HTTP/HTTPS 地址')
    .describe('要抓取的网页地址，长度不超过 8192，必须为含 host 的 HTTP/HTTPS URL。'),
});

const webFetchOutput = z.object({
  title: z.string().describe('页面标题'),
  content: z.string().describe('抓取后的 Markdown 正文'),
});

const webFetchToolConfig: toolConfig = {
  title: 'DeepSeek Web Fetch',
  description: '使用 DeepSeek Fetch API 抓取单个网页，以 Markdown 文本返回页面内容。',
  inputSchema: webFetchInput,
  outputSchema: webFetchOutput,
};

const webFetchCallback = async (
  args: z.infer<typeof webFetchInput>,
): Promise<CallToolResult> => {
  const { baseUrl, apiKey } = getEndpoints();
  if (!apiKey) return missingKeyResult();
  try {
    const response = await axios.post(
      `${baseUrl}/v1/tools/fetch`,
      { url: args.url },
      { headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' }, timeout: JSON_TIMEOUT_MS },
    );
    const data = response.data as { title?: unknown; content?: unknown };
    const title = typeof data?.title === 'string' ? data.title : '';
    let content = typeof data?.content === 'string' ? data.content : '';
    let truncated = false;
    if (content.length > FETCH_CONTENT_LIMIT) {
      content = content.slice(0, FETCH_CONTENT_LIMIT);
      truncated = true;
    }
    const text = `# ${title || '（无标题）'}\n\n${content}${truncated ? `\n\n……正文过长，已截断前 ${FETCH_CONTENT_LIMIT} 字符。` : ''}`;
    const result: CallToolResult = { content: [{ type: 'text', text }] };
    const parsed = webFetchOutput.safeParse({ title, content });
    if (parsed.success) {
      result.structuredContent = parsed.data;
    }
    return result;
  } catch (error) {
    return errorResult(`WebFetch 失败，${formatAxiosError(error)}`);
  }
};

export { webFetchToolConfig, webFetchCallback };
