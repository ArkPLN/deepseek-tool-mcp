import { createServer as createHttpServer } from 'node:http';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { getConfig } from './lib/config';
import { asrCallback, asrToolConfig } from './lib/tools/asr';
import { ocrCallback, ocrToolConfig } from './lib/tools/ocr';
import { ttsCallback, ttsToolConfig } from './lib/tools/tts';
import { webFetchCallback, webFetchToolConfig } from './lib/tools/webFetch';
import { webSearchCallback, webSearchToolConfig } from './lib/tools/webSearch';

const SERVER_VERSION = '1.2.0';

function createServer() {
  const server = new McpServer({
    name: 'deepseek-tool-mcp',
    version: SERVER_VERSION,
    description: 'DeepSeek 工具集合：网页搜索、网页抓取、OCR、语音合成（TTS）、语音识别（ASR）。',
  });
  server.registerTool('deepseek_web_search', webSearchToolConfig, webSearchCallback);
  server.registerTool('deepseek_web_fetch', webFetchToolConfig, webFetchCallback);
  server.registerTool('deepseek_ocr', ocrToolConfig, ocrCallback);
  server.registerTool('deepseek_tts', ttsToolConfig, ttsCallback);
  server.registerTool('deepseek_asr', asrToolConfig, asrCallback);
  return server;
}

async function readBody(req: import('node:http').IncomingMessage, limitBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > limitBytes) {
      throw new Error(`请求体超过上限 ${limitBytes} 字节。`);
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

async function startHttp(): Promise<void> {
  const config = getConfig();
  const handler = createMcpHandler(createServer, {
    legacy: 'stateless',
    onerror: (error) => console.error('DeepSeek MCP HTTP error:', error),
    // OCR 文件经 base64 编码后体积较大，放宽单次请求体上限。
    maxRequestBodySize: 200 * 1024 * 1024,
  });
  const server = createHttpServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://${config.HOST}:${config.PORT}`);
      if (req.method === 'GET' && url.pathname === '/healthz') {
        res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
        return;
      }
      if (url.pathname !== config.MCP_PATH) {
        res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not Found');
        return;
      }
      if (req.method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'text/plain' }).end('Method Not Allowed');
        return;
      }
      const body = await readBody(req, 200 * 1024 * 1024);
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value === undefined) continue;
        if (Array.isArray(value)) {
          for (const item of value) headers.append(key, item);
        } else {
          headers.set(key, value);
        }
      }
      const request = new Request(url.toString(), {
        method: 'POST',
        headers,
        body: new Blob([new Uint8Array(body)]),
      });
      const response = await handler.fetch(request);
      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });
      res.writeHead(response.status, responseHeaders);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error('DeepSeek MCP HTTP error:', error);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
      }
      res.end('Internal Server Error');
    }
  });
  await new Promise<void>((resolve) => {
    server.listen(config.PORT, config.HOST, () => {
      console.error(`DeepSeek MCP Server listening on http://${config.HOST}:${config.PORT}${config.MCP_PATH}`);
      resolve();
    });
  });
  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

function main(): void {
  let transport: string;
  try {
    transport = getConfig().TRANSPORT;
  } catch (error) {
    console.error('配置错误：', error instanceof Error ? error.message : String(error));
    process.exit(1);
    return;
  }
  if (transport === 'http') {
    startHttp().catch((error) => {
      console.error('DeepSeek MCP HTTP Server error:', error);
      process.exit(1);
    });
    return;
  }
  serveStdio(createServer, {
    onerror: (error) => console.error('DeepSeek MCP Server error:', error),
  });
  console.error('DeepSeek MCP Server running on stdio.');
}

main();
