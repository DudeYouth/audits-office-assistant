import { LocaleType } from "@univerjs/core";
import type { ICellData, IObjectMatrixPrimitiveType, IWorkbookData } from "@univerjs/core";

function workbookWithHeaderRow(name: string, headers: string[]): Partial<IWorkbookData> {
  const id = crypto.randomUUID();
  const sheetId = `sheet-${id.slice(0, 8)}`;
  const row0: IObjectMatrixPrimitiveType<ICellData> = {};
  headers.forEach((h, c) => {
    row0[c] = { v: h };
  });
  const cellData: IObjectMatrixPrimitiveType<IObjectMatrixPrimitiveType<ICellData>> = {
    0: row0,
  };
  return {
    id,
    name,
    appVersion: "0.22.1",
    locale: LocaleType.ZH_CN,
    styles: {},
    sheetOrder: [sheetId],
    sheets: {
      [sheetId]: {
        id: sheetId,
        name: "模板",
        cellData,
      },
    },
  };
}

export const auditTemplates = [
  {
    id: "gl-trial",
    title: "科目余额表",
    description: "科目编码、科目名称、期初、本期发生、期末等列头",
    build: () =>
      workbookWithHeaderRow("科目余额表", [
        "科目编码",
        "科目名称",
        "币种",
        "期初借方",
        "期初贷方",
        "本期借方",
        "本期贷方",
        "期末借方",
        "期末贷方",
      ]),
  },
  {
    id: "tb",
    title: "试算平衡表",
    description: "报表项目与审定金额勾稽",
    build: () =>
      workbookWithHeaderRow("试算平衡表", [
        "报表项目",
        "未审数",
        "调整借方",
        "调整贷方",
        "审定数",
        "上年审定",
        "变动说明",
      ]),
  },
  {
    id: "confirm",
    title: "函证控制表",
    description: "函证收发与回函状态",
    build: () =>
      workbookWithHeaderRow("函证清单", [
        "函证编号",
        "被函证单位",
        "函证科目",
        "发函日期",
        "回函日期",
        "回函相符",
        "差异说明",
        "经办人",
      ]),
  },
] as const;

export type AuditTemplateId = (typeof auditTemplates)[number]["id"];
