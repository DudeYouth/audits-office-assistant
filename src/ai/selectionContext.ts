import type { FUniver } from "@univerjs/core/facade";

export function buildSelectionContext(api: FUniver): string {
  const wb = api.getActiveWorkbook();
  if (!wb) return JSON.stringify({ error: "no_workbook" });
  const ws = wb.getActiveSheet();
  const r = ws.getActiveRange();
  if (!r) {
    return JSON.stringify({ sheetName: ws.getSheetName(), note: "no_active_range" });
  }
  const values = r.getValues();
  return JSON.stringify(
    {
      sheetName: ws.getSheetName(),
      rangeA1: r.getA1Notation(true),
      rowCount: values.length,
      colCount: values[0]?.length ?? 0,
      sample: values.slice(0, 20),
    },
    null,
    2,
  );
}
