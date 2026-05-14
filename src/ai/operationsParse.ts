/**
 * 协议：version 可选，缺省视为 1；仅支持 version 1。
 * setValues 中 null 与 "" 均按空单元格写入（与 apply 层 normalize 一致）。
 */

export type SetValuesOp = {
  op: "setValues";
  range: string;
  values: unknown[][];
};

export type SetValueOp = {
  op: "setValue";
  range: string;
  value: unknown;
};

export type InsertRowsBeforeOp = {
  op: "insertRowsBefore";
  beforeRow: number;
  count?: number;
};

export type InsertColumnsBeforeOp = {
  op: "insertColumnsBefore";
  beforeColumn: number;
  count?: number;
};

export type MergeOp = { op: "merge"; range: string };

export type BreakMergeOp = { op: "breakMerge"; range: string };

export type Operation =
  | SetValuesOp
  | SetValueOp
  | InsertRowsBeforeOp
  | InsertColumnsBeforeOp
  | MergeOp
  | BreakMergeOp;

export type OperationsPayload = {
  version?: number;
  operations: Operation[];
};

const MAX_OPS = 200;

function extractFromFencedJson(text: string): string | null {
  const re = /```(?:json)?\s*([\s\S]*?)```/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const inner = m[1]?.trim();
    if (inner && inner.startsWith("{")) return inner;
  }
  return null;
}

function extractBalancedObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) {
      if (esc) {
        esc = false;
        continue;
      }
      if (c === "\\") {
        esc = true;
        continue;
      }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      continue;
    }
    if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

function extractJsonText(text: string): string | null {
  return extractFromFencedJson(text) ?? extractBalancedObject(text);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function validateOperation(raw: unknown): Operation | null {
  if (!isPlainObject(raw) || typeof raw.op !== "string") {
    return null;
  }
  const { op } = raw;
  if (op === "setValues") {
    if (typeof raw.range !== "string" || !Array.isArray(raw.values)) return null;
    return { op: "setValues", range: raw.range, values: raw.values as unknown[][] };
  }
  if (op === "setValue") {
    if (typeof raw.range !== "string" || !("value" in raw)) return null;
    return { op: "setValue", range: raw.range, value: raw.value };
  }
  if (op === "insertRowsBefore") {
    if (typeof raw.beforeRow !== "number" || !Number.isFinite(raw.beforeRow)) return null;
    const count = raw.count;
    if (count !== undefined && (typeof count !== "number" || !Number.isFinite(count))) return null;
    return { op: "insertRowsBefore", beforeRow: raw.beforeRow, count };
  }
  if (op === "insertColumnsBefore") {
    if (typeof raw.beforeColumn !== "number" || !Number.isFinite(raw.beforeColumn)) return null;
    const count = raw.count;
    if (count !== undefined && (typeof count !== "number" || !Number.isFinite(count))) return null;
    return { op: "insertColumnsBefore", beforeColumn: raw.beforeColumn, count };
  }
  if (op === "merge") {
    if (typeof raw.range !== "string") return null;
    return { op: "merge", range: raw.range };
  }
  if (op === "breakMerge") {
    if (typeof raw.range !== "string") return null;
    return { op: "breakMerge", range: raw.range };
  }
  return null;
}

export type ParseResult =
  | { ok: true; data: OperationsPayload }
  | { ok: false; error: string };

export function parseOperationsFromAssistantText(text: string): ParseResult {
  const jsonText = extractJsonText(text.trim());
  if (!jsonText) {
    return { ok: false, error: "未找到可解析的 JSON（支持 ```json 代码块或首个平衡 {...}）" };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: "JSON 解析失败" };
  }
  if (!isPlainObject(parsed) || !Array.isArray(parsed.operations)) {
    return { ok: false, error: "根对象须包含 operations 数组" };
  }
  const ver = parsed.version;
  if (ver !== undefined && ver !== 1) {
    return { ok: false, error: `不支持的 version: ${String(ver)}（仅支持 1）` };
  }
  if (parsed.operations.length > MAX_OPS) {
    return { ok: false, error: `operations 超过上限 ${MAX_OPS} 条` };
  }
  const operations: Operation[] = [];
  for (let i = 0; i < parsed.operations.length; i++) {
    const op = validateOperation(parsed.operations[i]);
    if (!op) {
      return { ok: false, error: `第 ${i + 1} 条 operation 无效或不支持的 op` };
    }
    operations.push(op);
  }
  return { ok: true, data: { version: 1, operations } };
}

const MAX_SAMPLE_ROWS = 2000;
const MAX_SAMPLE_COLS = 200;

function inferSelectionSnapshotToPayload(
  parsed: Record<string, unknown>,
  activeSheetName: string | null,
): ParseResult {
  const ops = parsed.operations;
  if (Array.isArray(ops) && ops.length > 0) {
    return { ok: false, error: "infer_skipped_nonempty_operations" };
  }
  const rangeA1 = parsed.rangeA1;
  if (typeof rangeA1 !== "string" || !rangeA1.trim()) {
    return { ok: false, error: "infer_no_rangeA1" };
  }
  const r = rangeA1.trim();
  if (r.includes(",") || r.includes(";")) {
    return { ok: false, error: "infer_multi_range" };
  }
  const sn = parsed.sheetName;
  if (typeof sn === "string" && sn.length > 0 && activeSheetName && sn !== activeSheetName) {
    return { ok: false, error: "infer_sheet_mismatch" };
  }
  const sample = parsed.sample;
  if (!Array.isArray(sample) || sample.length === 0) {
    return { ok: false, error: "infer_no_sample" };
  }
  if (sample.length > MAX_SAMPLE_ROWS) {
    return { ok: false, error: `infer_sample_rows>${MAX_SAMPLE_ROWS}` };
  }
  for (let i = 0; i < sample.length; i++) {
    const row = sample[i];
    if (!Array.isArray(row)) return { ok: false, error: "infer_bad_row" };
    if (row.length > MAX_SAMPLE_COLS) return { ok: false, error: "infer_row_too_wide" };
  }
  return {
    ok: true,
    data: {
      version: 1,
      operations: [{ op: "setValues", range: r, values: sample as unknown[][] }],
    },
  };
}

/** 先解析标准 operations；失败时再尝试选区快照 JSON（rangeA1 + sample）→ 单条 setValues。 */
export function tryParseAssistantTablePayload(
  text: string,
  activeSheetName?: string | null,
): ParseResult {
  const std = parseOperationsFromAssistantText(text);
  if (std.ok && std.data.operations.length > 0) {
    return std;
  }
  const jsonText = extractJsonText(text.trim());
  if (!jsonText) {
    return std;
  }
  let parsedRoot: unknown;
  try {
    parsedRoot = JSON.parse(jsonText);
  } catch {
    return std;
  }
  if (!isPlainObject(parsedRoot)) {
    return std;
  }
  const rawOps = parsedRoot.operations;
  if (Array.isArray(rawOps) && rawOps.length > 0) {
    return std;
  }
  const inferred = inferSelectionSnapshotToPayload(parsedRoot, activeSheetName ?? null);
  if (inferred.ok) {
    return inferred;
  }
  return std;
}
