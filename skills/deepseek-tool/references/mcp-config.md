# MCP 配置

## stdio 模式（推荐，支持通过 npm 自动更新）

```json
{
  "mcpServers": {
    "deepseek-tool": {
      "command": [
        "npx",
        "-y",
        "deepseek-tool-mcp@latest"
      ],
      "environment": {
        "DEEPSEEK_API_KEY": "sk-请替换为实际密钥",
        "DEEPSEEK_BASE_URL": "https://api.deepseek.com"
      }
    }
  }
}
```

## HTTP 模式（Streamable HTTP）

启动命令：

```bash
TRANSPORT=http PORT=3000 HOST=127.0.0.1 MCP_PATH=/mcp \
  DEEPSEEK_API_KEY=sk-请替换为实际密钥 \
  node dist/index.js
```

- 健康检查：`GET /healthz` 返回 `ok`
- 调用地址：`POST /mcp`
- OCR 文件经 base64 编码后体积较大，服务端单次请求体上限为 200 MiB

## 环境变量

| 变量 | 是否必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `DEEPSEEK_API_KEY` | 是 | - | 在 https://platform.deepseek.com 申请 |
| `DEEPSEEK_BASE_URL` | 否 | `https://api.deepseek.com` | 去掉末尾斜线，可指向兼容代理 |
| `TRANSPORT` | 否 | `stdio` | `stdio` 或 `http` |
| `PORT` | 否 | `3000` | `http` 模式监听端口，范围 1～65535 |
| `HOST` | 否 | `127.0.0.1` | `http` 模式监听地址 |
| `MCP_PATH` | 否 | `/mcp` | `http` 模式调用路径，自动补齐前导斜线 |

## 常见错误

- 缺少密钥：返回 `缺少 DEEPSEEK_API_KEY`，设置环境变量后重试
- 401：密钥错误，检查密钥是否正确复制
- 402：账号余额不足，先充值后重试
- 429：触发限速，等待后重试
