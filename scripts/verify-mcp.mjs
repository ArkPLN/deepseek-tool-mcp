import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const EXPECTED_TOOLS = [
  'deepseek_web_search',
  'deepseek_web_fetch',
  'deepseek_ocr',
  'deepseek_tts',
  'deepseek_asr',
]

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['dist/index.js'],
  stderr: 'inherit',
})

const client = new Client({ name: 'verify-agent', version: '1.0.0' })

transport.onerror = (error) => console.error('[transport error]', error)

let failures = 0
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures += 1
}

await client.connect(transport)
console.error('[verify] connected, protocol', client.getServerVersion())

const { tools } = await client.listTools()
const names = tools.map((tool) => tool.name)
for (const name of EXPECTED_TOOLS) {
  check(`tool registered: ${name}`, names.includes(name))
}

// 以下用例不依赖网络：参数校验失败时服务端应直接返回 isError。
const offlineCases = [
  { name: 'deepseek_web_search', arguments: { query: '   ' } },
  { name: 'deepseek_web_fetch', arguments: { url: 'not-a-url' } },
  { name: 'deepseek_tts', arguments: { text: '   ' } },
  { name: 'deepseek_ocr', arguments: { fileBase64: '!!!', fileName: 'x.png' } },
  { name: 'deepseek_asr', arguments: { fileBase64: '', fileName: 'speech.wav' } },
]

for (const call of offlineCases) {
  const result = await client.callTool(call)
  check(`validation error: ${call.name}`, result.isError === true)
}

// 设置 DEEPSEEK_API_KEY 后可执行一次真实在线调用。
const apiKey = process.env.DEEPSEEK_API_KEY
if (apiKey && apiKey !== 'default' && apiKey !== '') {
  const result = await client.callTool({
    name: 'deepseek_web_search',
    arguments: { query: 'DeepSeek', count: 1 },
  })
  check('live web_search', result.isError !== true, JSON.stringify(result.content).slice(0, 200))
} else {
  console.log('SKIP live web_search — DEEPSEEK_API_KEY 未设置')
}

await client.close()
console.error('[verify] closed')

if (failures > 0) {
  console.error(`[verify] ${failures} check(s) failed`)
  process.exit(1)
}
console.error('[verify] all checks passed')
