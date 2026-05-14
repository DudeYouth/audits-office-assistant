import { createUniver, LocaleType, mergeLocales } from "@univerjs/presets";
import { UniverSheetsCorePreset } from "@univerjs/presets/preset-sheets-core";
import { defaultTheme } from "@univerjs/themes";
import type { FUniver } from "@univerjs/core/facade";
import sheetsZhCN from "@univerjs/preset-sheets-core/locales/zh-CN";

export function createSpreadsheetApp(containerId: string): {
  univer: import("@univerjs/core").Univer;
  univerAPI: FUniver;
} {
  return createUniver({
    locale: LocaleType.ZH_CN,
    locales: {
      zhCN: mergeLocales(sheetsZhCN),
    },
    theme: defaultTheme,
    presets: [
      UniverSheetsCorePreset({
        container: containerId,
        ribbonType: "classic",
      }),
    ],
  });
}

export function openBlankWorkbook(univerAPI: FUniver): void {
  const id = crypto.randomUUID();
  univerAPI.createWorkbook({
    id,
    name: "审计工作簿",
    appVersion: "0.22.1",
    locale: LocaleType.ZH_CN,
  });
}
