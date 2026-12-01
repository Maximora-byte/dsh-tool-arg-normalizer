import test from "node:test";
import assert from "node:assert/strict";
import { apply, normalizeToolArguments } from "../lib/index.js";

const grepSchema = {
  type: "object",
  properties: {
    pattern: { type: "string" },
    path: { type: "string" },
    limit: { type: "integer" },
    case_sensitive: { type: "boolean" },
    filter: { type: "object" },
    tags: { type: "array" },
  },
  required: ["pattern"],
};

test("maps common alias keys (query -> pattern, file_path -> path) and deletes unknown aliases", () => {
  const fixed = normalizeToolArguments(
    { query: "foo.*bar", file_path: "src/app.ts" },
    grepSchema
  );
  assert.equal(fixed.pattern, "foo.*bar");
  assert.equal("query" in fixed, false);
  assert.equal(fixed.path, "src/app.ts");
  assert.equal("file_path" in fixed, false);
});

test("maps command and edit string aliases", () => {
  const bashSchema = {
    type: "object",
    properties: { command: { type: "string" } },
    required: ["command"],
  };
  assert.deepEqual(normalizeToolArguments({ cmd: "ls -la" }, bashSchema), { command: "ls -la" });

  const editSchema = {
    type: "object",
    properties: {
      path: { type: "string" },
      old_string: { type: "string" },
      new_string: { type: "string" },
    },
  };
  assert.deepEqual(
    normalizeToolArguments({ file: "a.js", old_str: "a", replacement: "b" }, editSchema),
    { path: "a.js", old_string: "a", new_string: "b" }
  );
});

test("does not clobber alias key when it is declared in schema", () => {
  const searchSchema = {
    type: "object",
    properties: {
      query: { type: "string" },
      pattern: { type: "string" },
    },
  };
  const kept = normalizeToolArguments({ query: "hello" }, searchSchema);
  assert.equal(kept.query, "hello");
  assert.equal("pattern" in kept, false);
});

test("unpacks stringified JSON objects/arrays and leaves invalid JSON untouched", () => {
  const fixed = normalizeToolArguments(
    {
      pattern: "x",
      filter: '{"ext":"ts"}',
      tags: '["a","b"]',
    },
    grepSchema
  );
  assert.deepEqual(fixed.filter, { ext: "ts" });
  assert.deepEqual(fixed.tags, ["a", "b"]);

  const invalid = normalizeToolArguments(
    { pattern: "x", filter: "{not-valid-json" },
    grepSchema
  );
  assert.equal(invalid.filter, "{not-valid-json");
});

test("coerces stringified integer, number, and boolean scalars", () => {
  const schema = {
    type: "object",
    properties: {
      limit: { type: "integer" },
      ratio: { type: "number" },
      case_sensitive: { type: "boolean" },
    },
  };
  const fixed = normalizeToolArguments(
    { limit: "25", ratio: "0.75", case_sensitive: "false" },
    schema
  );
  assert.equal(fixed.limit, 25);
  assert.equal(fixed.ratio, 0.75);
  assert.equal(fixed.case_sensitive, false);
});

test("supports custom extraAliases option", () => {
  const schema = { type: "object", properties: { target: { type: "string" } } };
  const fixed = normalizeToolArguments(
    { dst: "out.txt" },
    schema,
    { extraAliases: { target: ["dst"] } }
  );
  assert.deepEqual(fixed, { target: "out.txt" });
});

test("apply(ctx) wraps ctx.tools.prepareExecution and restores on dispose", () => {
  let receivedInput = null;
  const disposeHandlers = [];
  const originalPrepare = function (input, next) {
    receivedInput = input;
    return next;
  };
  const registry = {
    get: (toolName) => (toolName === "grep" ? { parameters: grepSchema } : undefined),
    prepareExecution: originalPrepare,
  };
  const ctx = {
    tools: registry,
    on: (ev, fn) => {
      if (ev === "dispose") disposeHandlers.push(fn);
    },
  };

  apply(ctx);
  assert.notEqual(registry.prepareExecution, originalPrepare);

  registry.prepareExecution({ name: "grep", arguments: { regex: "TODO", limit: "10" } }, "ok");
  assert.equal(receivedInput.arguments.pattern, "TODO");
  assert.equal(receivedInput.arguments.limit, 10);
  assert.equal("regex" in receivedInput.arguments, false);

  for (const fn of disposeHandlers) fn();
  assert.equal(registry.prepareExecution, originalPrepare);
});
