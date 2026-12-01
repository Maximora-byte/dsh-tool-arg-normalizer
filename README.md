# dsh-tool-arg-normalizer

A zero-dependency [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) Cordis plugin that automatically normalizes common local-LLM tool-call argument mistakes before `@deepseek-ai/dsh-tools` schema validation runs.

---

## Why?

Quantized local models (e.g., 3-bit / 4-bit GGUF / NInfer models) occasionally emit valid intent with slightly mismatched tool-call arguments—causing repetitive `Error: invalid arguments: missing required property "pattern"` or type-validation loops:

- **Alias keys**: `query` / `regex` / `search` instead of `pattern`; `file_path` / `file` instead of `path`; `cmd` instead of `command`; `old_str` / `replacement` instead of `old_string` / `new_string`.
- **Stringified JSON**: `{ "ext": "ts" }` or `["a", "b"]` serialized as a raw string instead of a native JSON object/array.
- **Stringified scalars**: `"25"` for `integer`/`number` or `"true"`/`"false"` for `boolean`.

`dsh-tool-arg-normalizer` intercepts `ctx.tools.prepareExecution` and repairs these deterministically **without** modifying any declared schema fields or making extra model calls.

## Installation

### From GitHub (Web / Custom Profile)

```bash
dsh plugin --profile web add github:Maximora-byte/dsh-tool-arg-normalizer
```

### From npm (once published)

```bash
dsh plugin --profile web add dsh-tool-arg-normalizer
```

## Configuration (Optional)

In your profile's `cordis.patch.yml`:

```yaml
- id: dsh-tool-arg-normalizer
  name: dsh-tool-arg-normalizer
  config:
    enabled: true
    parseJsonStrings: true
    coerceScalars: true
    extraAliases:
      target:
        - dst
```

## Safety Guarantees

- **Non-clobbering**: An alias key is **never** rewritten if that key is itself declared in the tool's JSON Schema `properties` or if the target key is already present.
- **Lossless fallback**: Invalid JSON strings or non-numeric strings are passed through untouched.
- **Clean disposal**: Restores the original `ctx.tools.prepareExecution` method when unloaded.

---

## 简体中文说明

专为 **DeepSeek Harness (`dsh`)** 编写的零依赖本地模型工具参数纠偏插件，在 `@deepseek-ai/dsh-tools` 校验参数前自动修复本地量化模型常见的传参小毛病：

1. **常见字段别名自动归一**：如 `grep`/`glob` 把 `pattern` 错写成 `query`/`regex`/`search`、`file_path` → `path`、`cmd` → `command`、`old_str`/`replacement` → `old_string`/`new_string`（仅当别名本身未在工具 Schema 中声明时才替换，绝不误伤）。
2. **字符串化 JSON 自动解包**：将包成字符串的 `{...}` / `[...]` 自动还原为原生对象/数组。
3. **标量类型纠偏**：将 `"25"`、`"true"`/`"false"` 自动转为数字/布尔值。

### 安装命令

```bash
dsh plugin --profile web add github:Maximora-byte/dsh-tool-arg-normalizer
```

## License

MIT
