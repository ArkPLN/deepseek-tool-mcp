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

const webSearchInput = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'query 不能为空')
    .max(128, 'query 最长 128 个字符')
    .describe('搜索词，1～128 个 Unicode 字符，不能全为空白，支持 site:/-site:/-/精确短语/lang:/after:/before: 等搜索语法。'),
  count: z
    .number()
    .int()
    .min(1, 'count 最小为 1')
    .max(50, 'count 最大为 50')
    .default(10)
    .describe('返回条数，1～50，默认 10。'),
  ori_question: z
    .string()
    .trim()
    .max(128, 'ori_question 最长 128 个字符')
    .optional()
    .describe('触发搜索的用户原始问题，1～128 个字符，有助于更好地理解搜索意图。'),
  localization: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .optional()
    .describe('用于优先返回本地化搜索结果的 IP 地址。'),
  need_content: z
    .boolean()
    .default(false)
    .describe('是否在 content 中返回网页正文，为 false 时 content 恒为空字符串。'),
});

const webSearchItem = z.object({
  rerank_score: z.number().describe('排序分数'),
  title: z.string().describe('标题'),
  url: z.string().describe('结果链接'),
  snippet: z.string().describe('短摘要'),
  summary: z.string().describe('长摘要'),
  content: z.string().describe('网页正文'),
  site_name: z.string().nullable().optional().describe('站点名称'),
  site_icon: z.string().nullable().optional().describe('站点图标 URL'),
  date: z.string().nullable().optional().describe('发布时间，UTC 的 RFC 3339 格式'),
  authority: z.number().describe('网页权威性，0～4（-1 表示未知）'),
});

const webSearchOutput = z.object({
  results: z.array(webSearchItem).describe('搜索结果列表'),
});

const webSearchToolConfig: toolConfig = {
  title: 'DeepSeek Web Search',
  description: '使用 DeepSeek Search API 按关键词搜索实时网页，返回标题、链接、摘要，支持站点限定与本地化。',
  inputSchema: webSearchInput,
  outputSchema: webSearchOutput,
};

const webSearchCallback = async (
  args: z.infer<typeof webSearchInput>,
): Promise<CallToolResult> => {
  const { baseUrl, apiKey } = getEndpoints();
  if (!apiKey) return missingKeyResult();
  try {
    const response = await axios.post(
      `${baseUrl}/v1/tools/search`,
      {
        query: args.query,
        count: args.count,
        ori_question: args.ori_question ?? null,
        localization: args.localization ?? '',
        need_content: args.need_content,
      },
      { headers: { ...authHeaders(apiKey), 'Content-Type': 'application/json' }, timeout: JSON_TIMEOUT_MS },
    );
    const data = response.data as { results?: Array<Record<string, unknown>> };
    const results = Array.isArray(data?.results) ? data.results : [];
    if (results.length === 0) {
      return { content: [{ type: 'text', text: '搜索正常结束，但没有匹配结果。' }] };
    }
    const lines = results.map((item, index) => {
      const record = item as Record<string, unknown>;
      const title = String(record.title ?? '');
      const url = String(record.url ?? '');
      const summary = String(record.summary ?? record.snippet ?? '');
      return `${index + 1}. ${title}\n   ${url}\n   ${summary}`;
    });
    const text = `共 ${results.length} 条搜索结果：\n\n${lines.join('\n\n')}`;
    const result: CallToolResult = { content: [{ type: 'text', text }] };
    const parsed = webSearchOutput.safeParse(data);
    if (parsed.success) {
      result.structuredContent = parsed.data;
    }
    return result;
  } catch (error) {
    return errorResult(`WebSearch 失败，${formatAxiosError(error)}`);
  }
};

export { webSearchToolConfig, webSearchCallback };
