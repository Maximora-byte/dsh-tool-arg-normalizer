export const name = "dsh-tool-arg-normalizer";
export const inject: readonly ["tools"];

export const DEFAULT_ALIAS_MAP: Readonly<Record<string, readonly string[]>>;

export interface NormalizeOptions {
  parseJsonStrings?: boolean;
  coerceScalars?: boolean;
  extraAliases?: Record<string, string[]>;
}

export interface PluginConfig extends NormalizeOptions {
  enabled?: boolean;
}

export function normalizeToolArguments(
  args: Record<string, unknown>,
  schema: { properties?: Record<string, Record<string, unknown>> } | undefined,
  options?: NormalizeOptions
): Record<string, unknown>;

export function apply(ctx: {
  tools?: {
    get?: (name: string, agent?: unknown) => { parameters?: Record<string, unknown> } | undefined;
    prepareExecution?: (input: Record<string, unknown>, next: unknown) => unknown;
  };
  on?: (event: string, listener: () => void) => void;
}, config?: PluginConfig): void;
