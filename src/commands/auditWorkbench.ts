import type { FUniver } from "@univerjs/core/facade";

export function insertAuditTrailColumn(api: FUniver): string | null {
  const wb = api.getActiveWorkbook();
  if (!wb) return "没有活动工作簿";
  const ws = wb.getActiveSheet();
  const last = ws.getMaxColumns() - 1;
  ws.insertColumnAfter(last);
  const col = ws.getMaxColumns() - 1;
  ws.getRange(0, col).setValue("审计备注");
  return null;
}

export function fillActiveRangePlaceholder(api: FUniver): string | null {
  const wb = api.getActiveWorkbook();
  if (!wb) return "没有活动工作簿";
  const ws = wb.getActiveSheet();
  const r = ws.getActiveRange();
  if (!r) return "请先选中单元格区域";
  r.setValue("待补充");
  return null;
}
