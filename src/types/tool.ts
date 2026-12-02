import type { StandardSchemaWithJSON,ToolAnnotations,Icon,} from "@modelcontextprotocol/server";
import type { ScopeChallengeHandler } from "@modelcontextprotocol/server";

// MCP工具配置中的工具定义
export interface toolConfig {
  title: string;
  description?: string;
  inputSchema: any;
  outputSchema?: StandardSchemaWithJSON<unknown, unknown>;
  annotations?: ToolAnnotations;
  icons?: Icon[];
  scopeChallenge?: ScopeChallengeHandler;
  _meta?: Record<string, unknown>;
}

// MCP工具配置
export interface registerToolConfig {
  name: string;
  config: toolConfig;
  callback: Function | void;
}
