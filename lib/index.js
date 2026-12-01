export const name = "dsh-tool-arg-normalizer";
export const inject = ["tools"];

export const DEFAULT_ALIAS_MAP = Object.freeze({
  pattern: ["query", "regex", "search", "keyword", "term", "glob", "text"],
  path: ["file_path", "filepath", "file", "target_path", "directory", "dir"],
  command: ["cmd", "script", "shell_command"],
  content: ["body", "new_content", "text"],
  old_string: ["old_str", "oldText", "old_text"],
  new_string: ["new_str", "newText", "new_text", "replacement"],
});

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function mergeAliasMap(extraAliases) {
  if (!isPlainObject(extraAliases)) return DEFAULT_ALIAS_MAP;
  const merged = { ...DEFAULT_ALIAS_MAP };
  for (const [target, aliases] of Object.entries(extraAliases)) {
    if (!Array.isArray(aliases)) continue;
    const base = Array.isArray(merged[target]) ? merged[target] : [];
    merged[target] = [...new Set([...aliases.filter((a) => typeof a === "string"), ...base])];
  }
  return merged;
}

function coerceValue(val, propSchema, { parseJsonStrings = true, coerceScalars = true } = {}) {
  if (!isPlainObject(propSchema) || typeof val !== "string") return val;

  const t = propSchema.type;
  const trimmed = val.trim();
  const expectsComposite =
    t === "object" ||
    t === "array" ||
    Array.isArray(propSchema.oneOf) ||
    Array.isArray(propSchema.anyOf);

  if (parseJsonStrings && expectsComposite && (trimmed.startsWith("{") || trimmed.startsWith("["))) {
    try {
      const parsed = JSON.parse(trimmed);
      if (t === "object" && isPlainObject(parsed)) return parsed;
      if (t === "array" && Array.isArray(parsed)) return parsed;
      if (t === void 0 && (isPlainObject(parsed) || Array.isArray(parsed))) return parsed;
    } catch {
      // Keep original string if it is not valid JSON.
    }
  }

  if (coerceScalars) {
    if ((t === "integer" || t === "number") && trimmed !== "" && !Number.isNaN(Number(trimmed))) {
      const n = Number(trimmed);
      if (Number.isFinite(n) && (t === "number" || Number.isInteger(n))) return n;
    }
    if (t === "boolean") {
      if (trimmed === "true") return true;
      if (trimmed === "false") return false;
    }
  }

  return val;
}

export function normalizeToolArguments(args, schema, options = {}) {
  if (!isPlainObject(args) || !isPlainObject(schema?.properties)) {
    return args;
  }

  const props = schema.properties;
  const aliasMap = mergeAliasMap(options.extraAliases);
  const out = { ...args };

  for (const [targetKey, aliases] of Object.entries(aliasMap)) {
    if (!Object.hasOwn(props, targetKey) || Object.hasOwn(out, targetKey)) continue;
    for (const alias of aliases) {
      if (Object.hasOwn(props, alias)) continue;
      if (Object.hasOwn(out, alias) && out[alias] !== void 0) {
        out[targetKey] = out[alias];
        delete out[alias];
        break;
      }
    }
  }

  for (const [key, propSchema] of Object.entries(props)) {
    if (Object.hasOwn(out, key)) {
      out[key] = coerceValue(out[key], propSchema, options);
    }
  }

  return out;
}

export function apply(ctx, config = {}) {
  if (config?.enabled === false) return;
  const registry = ctx.tools;
  if (typeof registry?.prepareExecution !== "function") return;

  const origPrepareExecution = registry.prepareExecution;
  const options = {
    parseJsonStrings: config?.parseJsonStrings !== false,
    coerceScalars: config?.coerceScalars !== false,
    extraAliases: config?.extraAliases,
  };

  registry.prepareExecution = function patchedPrepareExecution(input, next) {
    let normalizedInput = input;
    if (isPlainObject(input) && isPlainObject(input.arguments)) {
      const toolDef = registry.get?.(input.name, input.agent);
      const schema = toolDef?.parameters;
      const fixedArgs = normalizeToolArguments(input.arguments, schema, options);
      if (fixedArgs !== input.arguments) {
        normalizedInput = { ...input, arguments: fixedArgs };
      }
    }
    return origPrepareExecution.call(this, normalizedInput, next);
  };

  ctx.on?.("dispose", () => {
    if (registry.prepareExecution !== origPrepareExecution) {
      registry.prepareExecution = origPrepareExecution;
    }
  });
}
