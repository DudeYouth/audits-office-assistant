import { LocaleType, BooleanNumber, CellValueType } from "@univerjs/core";
import type {
  ICellData,
  IObjectMatrixPrimitiveType,
  IRange,
  IWorkbookData,
  IWorksheetData,
} from "@univerjs/core";
import type { CellObject, WorkBook, WorkSheet } from "xlsx";
import * as XLSX from "xlsx";

function resolveSharedString(wb: WorkBook, index: number): string {
  const strings = (wb as WorkBook & { Strings?: unknown }).Strings;
  if (!strings || typeof strings !== "object") return "";
  const arr = strings as unknown as unknown[];
  const item = arr[index];
  if (item == null) return "";
  if (typeof item === "string") return item;
  if (typeof item === "object" && item !== null && "r" in item) {
    const rich = (item as { r?: Array<{ t?: string }> }).r;
    if (Array.isArray(rich)) return rich.map((p) => p.t ?? "").join("");
  }
  if (typeof item === "object" && item !== null && "t" in item) {
    return String((item as { t?: string }).t ?? "");
  }
  return String(item);
}

function xlsxCellToICell(wb: WorkBook, cell: CellObject): ICellData | null {
  if (cell.t === "z") return null;
  const out: ICellData = {};
  if (cell.f) {
    out.f = cell.f.startsWith("=") ? cell.f : `=${cell.f}`;
  }
  let raw = cell.v;
  if (cell.t === "s" && typeof raw === "number") {
    raw = resolveSharedString(wb, raw);
  }
  if (cell.t === "d" && raw instanceof Date) {
    out.v = raw.toISOString().slice(0, 10);
    out.t = CellValueType.STRING;
    return out;
  }
  if (cell.t === "b") {
    out.v = Boolean(raw);
    out.t = CellValueType.BOOLEAN;
    return out;
  }
  if (cell.t === "n") {
    if (typeof raw === "number" && !Number.isNaN(raw)) {
      out.v = raw;
      out.t = CellValueType.NUMBER;
    }
    if (out.f) return out;
    const n = typeof raw === "number" ? raw : Number(raw);
    if (Number.isNaN(n)) return null;
    out.v = n;
    out.t = CellValueType.NUMBER;
    return out;
  }
  if (cell.t === "e") {
    out.v = String(raw ?? "#ERROR");
    out.t = CellValueType.STRING;
    return out;
  }
  const sv = raw != null ? String(raw) : (cell.w ?? "");
  if (sv === "" && !out.f) return null;
  out.v = sv;
  out.t = CellValueType.STRING;
  return out;
}

function sheetToCellData(wb: WorkBook, ws: WorkSheet): IObjectMatrixPrimitiveType<ICellData> {
  const cellData: IObjectMatrixPrimitiveType<ICellData> = {};
  if (!ws["!ref"]) return cellData;
  const range = XLSX.utils.decode_range(ws["!ref"]);
  for (let R = range.s.r; R <= range.e.r; R += 1) {
    for (let C = range.s.c; C <= range.e.c; C += 1) {
      const addr = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = ws[addr] as CellObject | undefined;
      if (!cell) continue;
      const u = xlsxCellToICell(wb, cell);
      if (!u) continue;
      if (!cellData[R]) cellData[R] = {};
      cellData[R][C] = u;
    }
  }
  return cellData;
}

function sheetMerges(ws: WorkSheet): IRange[] {
  const merges = ws["!merges"];
  if (!merges?.length) return [];
  return merges.map((m) => ({
    startRow: m.s.r,
    startColumn: m.s.c,
    endRow: m.e.r + 1,
    endColumn: m.e.c + 1,
  }));
}

function sheetDimensions(ws: WorkSheet): { maxRow: number; maxCol: number } {
  if (!ws["!ref"]) return { maxRow: 0, maxCol: 0 };
  const r = XLSX.utils.decode_range(ws["!ref"]);
  return { maxRow: r.e.r, maxCol: r.e.c };
}

function defaultSheetStub(
  partial: Pick<IWorksheetData, "id" | "name" | "cellData" | "mergeData" | "rowCount" | "columnCount">,
): Partial<IWorksheetData> {
  return {
    ...partial,
    tabColor: "",
    hidden: BooleanNumber.FALSE,
    freeze: { xSplit: 0, ySplit: 0, startRow: 0, startColumn: 0 },
    zoomRatio: 1,
    scrollTop: 0,
    scrollLeft: 0,
    defaultColumnWidth: 88,
    defaultRowHeight: 24,
    rowData: {},
    columnData: {},
    rowHeader: { width: 46 },
    columnHeader: { height: 20 },
    showGridlines: BooleanNumber.TRUE,
    rightToLeft: BooleanNumber.FALSE,
  };
}

export function xlsxWorkbookToUniver(wb: WorkBook, workbookName: string): Partial<IWorkbookData> {
  const id = crypto.randomUUID();
  const sheetOrder: string[] = [];
  const sheets: Record<string, Partial<IWorksheetData>> = {};
  const names = wb.SheetNames?.length ? wb.SheetNames : ["Sheet1"];

  for (const sheetName of names) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const sheetId = `sheet-${crypto.randomUUID().slice(0, 12)}`;
    sheetOrder.push(sheetId);
    const cellData = sheetToCellData(wb, ws);
    const mergeData = sheetMerges(ws);
    const { maxRow, maxCol } = sheetDimensions(ws);
    sheets[sheetId] = defaultSheetStub({
      id: sheetId,
      name: sheetName.slice(0, 31) || "Sheet",
      cellData,
      mergeData,
      rowCount: Math.max(maxRow + 1, 1000),
      columnCount: Math.max(maxCol + 1, 26),
    });
  }

  if (sheetOrder.length === 0) {
    const sheetId = `sheet-${crypto.randomUUID().slice(0, 12)}`;
    sheetOrder.push(sheetId);
    sheets[sheetId] = defaultSheetStub({
      id: sheetId,
      name: "Sheet1",
      cellData: {},
      mergeData: [],
      rowCount: 1000,
      columnCount: 26,
    });
  }

  return {
    id,
    name: workbookName || "导入",
    appVersion: "0.22.1",
    locale: LocaleType.ZH_CN,
    styles: {},
    sheetOrder,
    sheets,
  };
}

async function readWorkbookFromFile(file: File): Promise<WorkBook> {
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (ext === "csv" || file.type === "text/csv") {
    const text = await file.text();
    const clean = text.replace(/^\uFEFF/, "");
    return XLSX.read(clean, { type: "string", codepage: 65001 });
  }
  const buf = await file.arrayBuffer();
  return XLSX.read(buf, { type: "array", cellDates: true });
}

export async function fileToUniverSnapshot(file: File): Promise<Partial<IWorkbookData>> {
  const baseName = file.name.replace(/\.[^.]+$/, "") || "导入";
  const wb = await readWorkbookFromFile(file);
  return xlsxWorkbookToUniver(wb, baseName);
}
