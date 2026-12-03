# 网页检索（deepseek_web_search）

使用 DeepSeek Search API 按关键字检索实时网页。

## 入参

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `query` | string | 是 | 搜索词，1～128 个字符，支持 `site:` / `-site:` / `-` / 精确短语 / `lang:` / `after:` / `before:` 语法 |
| `count` | number | 否 | 返回条数，1～50，默认为 10 |
| `ori_question` | string | 否 | 用户原始问题，最长 128 个字符，用于理解搜索意图 |
| `localization` | string | 否 | IP 地址，最长 64 个字符，用于优先返回本地化结果 |
| `need_content` | boolean | 否 | 是否返回网页正文，默认为 false，为 false 时 `content` 为空字符串 |

## 返回

文本内容为编号列表，每条包含标题、链接、摘要；结构化内容为 `results` 数组，每项包含：

- `title` / `url` / `snippet` / `summary` / `content`
- `site_name` / `site_icon` / `date`（发布时间，UTC 的 RFC 3339 格式）
- `rerank_score`（排序分数）、`authority`（权威性 0～4，-1 表示未知）

无匹配结果时返回 `搜索正常结束，但没有匹配结果。`

## 使用建议

1. 通用问题先用 5～10 条验证方向，需要深挖再把 `count` 放大
2. 限定站点使用 `site:example.com 关键字`，排除站点使用 `-site:example.com`
3. 只有需要正文才把 `need_content` 设为 true，否则只取摘要以节省流量
4. 拿到链接后如需全文，继续调用 `deepseek_web_fetch`
