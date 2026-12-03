# OCR 文档识别（deepseek_ocr）

识别 PDF、Word、PowerPoint 文档或图片中的文字，按页返回结果。文件通过 base64 传入，不会存入 Files API。

## 入参

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `fileBase64` | string | 是 | 文件 base64 编码，支持 data URL 前缀，解码后上限 100 MiB |
| `fileName` | string | 是 | 文件名，最长 255 个字符，必须保留扩展名，例如 `document.pdf`、`scan.png` |
| `purpose` | string | 否 | `text_recognition`（默认）或 `rich_layout_recognition` |

`purpose` 语义：

- `text_recognition`：不含图片的 Word、PowerPoint 直接提取文字，其他文件逐页识别
- `rich_layout_recognition`：全部文件逐页识别

支持的扩展名包括 `pdf` `doc` `docx` `ppt` `pptx` `png` `jpg` `jpeg` `webp` `gif` `bmp` `tif` `tiff`，未知扩展名按 `application/octet-stream` 发送。

## 返回

- 文本内容为 `OCR 完成，共 N 页` 加逐页文本
- 单页展示上限 8000 字符，超长单页截断并标注 `文本不完整`
- `finish_reason` 为 `length` 表示该页文本不完整
- 结构化内容为 `{ id, purpose, page_count, pages: [{ index, text, finish_reason }] }`，页码从 0 开始

## 使用建议

1. 调用前确认文件名扩展名与实际文件类型一致
2. 大文件优先使用 HTTP 传输，stdio 传输超大 base64 容易受客户端限制
3. 返回页数与预期不符时，先检查原文件是否为扫描件合集或图片型 PDF
