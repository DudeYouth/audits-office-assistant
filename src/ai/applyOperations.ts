import type { FUniver } from "@univerjs/core/facade";
import type { CellValue } from "@univerjs/core";
import {
  tryParseAssistantTablePayload,
  type OperationsPayload,
  type Operation,
} from "@/ai/operationsParse";

const MAX_VALUE_ROWS = 2000;
const MAX_VALUE_COLS = 200;

export { parseOperationsFromAssistantText, tryParseAssistantTablePayload } from "@/ai/operationsParse";

/** 协议：setValues 中 null / undefined 与 "" 均写入空单元格（显示为空）。 */
function normalizeCell(v: unknown): CellValue {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  return String(v);
}

function normalizeValuesMatrix(values: unknown[][]): CellValue[][] {
  const rows: CellValue[][] = [];
  if (values.length > MAX_VALUE_ROWS) {
    throw new Error(`values 行数超过 ${MAX_VALUE_ROWS}`);
  }
  for (let r = 0; r < values.length; r++) {
    const row = values[r];
    if (!Array.isArray(row)) throw new Error(`values[${r}] 须为数组`);
    if (row.length > MAX_VALUE_COLS) {
      throw new Error(`values[${r}] 列数超过 ${MAX_VALUE_COLS}`);
    }
    rows.push(row.map((c) => normalizeCell(c)));
  }
  return rows;
}

type FWorksheet = ReturnType<NonNullable<ReturnType<FUniver["getActiveWorkbook"]>>["getActiveSheet"]>;

function runOp(ws: FWorksheet, op: Operation): void {
  switch (op.op) {
    case "setValues": {
      const matrix = normalizeValuesMatrix(op.values);
      ws.getRange(op.range).setValues(matrix);
      break;
    }
    case "setValue": {
      ws.getRange(op.range).setValue(normalizeCell(op.value));
      break;
    }
    case "insertRowsBefore": {
      const n = op.count !== undefined ? Math.max(1, Math.floor(op.count)) : 1;
      const row = Math.max(0, Math.floor(op.beforeRow));
      ws.insertRowsBefore(row, n);
      break;
    }
    case "insertColumnsBefore": {
      const n = op.count !== undefined ? Math.max(1, Math.floor(op.count)) : 1;
      const col = Math.max(0, Math.floor(op.beforeColumn));
      ws.insertColumnsBefore(col, n);
      break;
    }
    case "merge": {
      ws.getRange(op.range).merge();
      break;
    }
    case "breakMerge": {
      ws.getRange(op.range).breakApart();
      break;
    }
  }
}

export function applyOperationsPayload(api: FUniver, payload: OperationsPayload): string | null {
  const wb = api.getActiveWorkbook();
  if (!wb) return "没有活动工作簿";
  const ws = wb.getActiveSheet();
  const errors: string[] = [];
  for (let i = 0; i < payload.operations.length; i++) {
    try {
      runOp(ws, payload.operations[i]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`#${i + 1} ${payload.operations[i].op}: ${msg}`);
    }
  }
  return errors.length ? errors.join("\n") : null;
}

export function tryApplyOperationsFromAssistant(api: FUniver, assistantText: string): string | null {
  const wb = api.getActiveWorkbook();
  const sheetName = wb?.getActiveSheet()?.getSheetName() ?? null;
  const parsed = tryParseAssistantTablePayload(assistantText, sheetName);
  if (!parsed.ok) return parsed.error;
  return applyOperationsPayload(api, parsed.data);
}
