<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, shallowRef } from "vue";
import AiChatPanel from "@/components/AiChatPanel.vue";
import AiSettingsModal from "@/components/AiSettingsModal.vue";
import TemplateLibraryModal from "@/components/TemplateLibraryModal.vue";
import { createSpreadsheetApp, openBlankWorkbook } from "@/spreadsheet/bootstrap";
import { univerKey, type UniverBundle } from "@/spreadsheet/injectionKeys";
import { useAiSettingsStore } from "@/stores/aiSettings";
import { insertAuditTrailColumn, fillActiveRangePlaceholder } from "@/commands/auditWorkbench";
import { fileToUniverSnapshot } from "@/io/importWorkbook";
import { registerAiSelectionContextMenu } from "@/spreadsheet/aiContextMenu";

const hostId = "univer-sheet-root";
const bundle = shallowRef<UniverBundle | null>(null);
provide(univerKey, bundle);

const settingsOpen = ref(false);
const templatesOpen = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const aiSettings = useAiSettingsStore();

const api = computed(() => bundle.value?.univerAPI ?? null);

onMounted(() => {
  aiSettings.hydrate();
  const b = createSpreadsheetApp(hostId);
  bundle.value = b;
  openBlankWorkbook(b.univerAPI);
  registerAiSelectionContextMenu(b.univerAPI, () => bundle.value?.univerAPI ?? null);
});

onBeforeUnmount(() => {
  bundle.value?.univer.dispose();
  bundle.value = null;
});

function runAudit(fn: (a: NonNullable<typeof api.value>) => string | null) {
  const u = api.value;
  if (!u) return;
  const err = fn(u);
  if (err) window.alert(err);
}

function triggerImport() {
  fileInput.value?.click();
}

async function onImportFile(ev: Event) {
  const input = ev.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  const u = api.value;
  if (!file || !u) return;
  try {
    const snapshot = await fileToUniverSnapshot(file);
    u.getActiveWorkbook()?.dispose();
    u.createWorkbook(snapshot);
  } catch (e) {
    window.alert(e instanceof Error ? e.message : "导入失败");
  }
}
</script>

<template>
  <div class="app-root">
    <header class="topbar">
      <div class="brand">审计表格助手</div>
      <input
        ref="fileInput"
        class="sr-only"
        type="file"
        accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
        @change="onImportFile"
      />
      <nav class="nav">
        <button type="button" class="nav-btn" @click="triggerImport">导入表格</button>
        <button type="button" class="nav-btn" @click="settingsOpen = true">文件 · AI 设置</button>
        <button type="button" class="nav-btn" @click="templatesOpen = true">审计模板库</button>
        <button type="button" class="nav-btn" @click="runAudit(insertAuditTrailColumn)">插入「审计备注」列</button>
        <button type="button" class="nav-btn" @click="runAudit(fillActiveRangePlaceholder)">选中区填「待补充」</button>
      </nav>
    </header>
    <main class="main">
      <div :id="hostId" class="univer-host" />
      <AiChatPanel />
    </main>
    <AiSettingsModal :open="settingsOpen" @close="settingsOpen = false" />
    <TemplateLibraryModal :open="templatesOpen" @close="templatesOpen = false" />
  </div>
</template>

<style scoped>
.app-root {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 12px;
  border-bottom: 1px solid #e5e7eb;
  background: #fff;
}
.brand {
  font-weight: 700;
  font-size: 15px;
}
.nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.nav-btn {
  border: 1px solid #d1d5db;
  background: #f9fafb;
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}
.nav-btn:hover {
  background: #eef2ff;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
