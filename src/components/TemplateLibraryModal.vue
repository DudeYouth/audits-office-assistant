<script setup lang="ts">
import { inject } from "vue";
import { auditTemplates } from "@/audit/templates";
import { univerKey } from "@/spreadsheet/injectionKeys";

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: "close"): void }>();

const bundle = inject(univerKey)!;

function apply(id: (typeof auditTemplates)[number]["id"]) {
  const api = bundle.value?.univerAPI;
  if (!api) return;
  const tpl = auditTemplates.find((t) => t.id === id);
  if (!tpl) return;
  const wb = api.getActiveWorkbook();
  wb?.dispose();
  api.createWorkbook(tpl.build());
  emit("close");
}
</script>

<template>
  <div v-if="open" class="mask" @click.self="emit('close')">
    <div class="modal" role="dialog" aria-modal="true">
      <header class="hdr">
        <h2>审计模板库</h2>
        <button type="button" class="icon-btn" aria-label="关闭" @click="emit('close')">×</button>
      </header>
      <ul class="list">
        <li v-for="t in auditTemplates" :key="t.id">
          <div>
            <div class="title">{{ t.title }}</div>
            <div class="desc">{{ t.description }}</div>
          </div>
          <button type="button" class="btn" @click="apply(t.id)">套用</button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}
.modal {
  width: min(520px, 94vw);
  max-height: 80vh;
  overflow: auto;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
}
.hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #eee;
  position: sticky;
  top: 0;
  background: #fff;
}
.hdr h2 {
  margin: 0;
  font-size: 16px;
}
.icon-btn {
  border: none;
  background: transparent;
  font-size: 22px;
  cursor: pointer;
}
.list {
  list-style: none;
  margin: 0;
  padding: 8px 12px 16px;
}
.list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 8px;
  border-bottom: 1px solid #f3f4f6;
}
.title {
  font-weight: 600;
  font-size: 14px;
}
.desc {
  font-size: 12px;
  color: #6b7280;
  margin-top: 4px;
}
.btn {
  border: none;
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 13px;
  cursor: pointer;
  background: #059669;
  color: #fff;
  flex-shrink: 0;
}
</style>
