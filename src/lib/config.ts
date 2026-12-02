import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

// 在不引入 dotenv 依赖的前提下，按需加载工作目录下的 .env 文件。
// 已存在的环境变量优先级更高，不会被 .env 覆盖。
function loadDotEnv(): void {
  const candidates = [process.env.DOTENV_PATH, join(process.cwd(), '.env')];
  for (const file of candidates) {
    if (!file) continue;
    try {
      if (!existsSync(file)) continue;
      const text = readFileSync(file, 'utf8');
      for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq <= 0) continue;
        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();
        if (value.length >= 2) {
          const first = value[0];
          const last = value[value.length - 1];
          if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
            value = value.slice(1, -1);
          }
        }
        if (key && !(key in process.env)) {
          process.env[key] = value;
        }
      }
      break;
    } catch {
      // .env 读取失败时完全依赖环境变量，不中断启动。
    }
  }
}

const envSchema = z.object({
  DEEPSEEK_API_KEY: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : undefined;
    }),
  DEEPSEEK_BASE_URL: z
    .string()
    .default('https://api.deepseek.com')
    .transform((value) => value.trim().replace(/\/+$/, '') || 'https://api.deepseek.com'),
  TRANSPORT: z.enum(['stdio', 'http']).default('stdio'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('127.0.0.1'),
  MCP_PATH: z
    .string()
    .default('/mcp')
    .transform((value) => (value.startsWith('/') ? value : `/${value}`)),
});

export type AppConfig = z.infer<typeof envSchema>;

let cached: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cached) return cached;
  loadDotEnv();
  cached = envSchema.parse({
    DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
    DEEPSEEK_BASE_URL: process.env.DEEPSEEK_BASE_URL,
    TRANSPORT: process.env.TRANSPORT,
    PORT: process.env.PORT,
    HOST: process.env.HOST,
    MCP_PATH: process.env.MCP_PATH,
  });
  return cached;
}
