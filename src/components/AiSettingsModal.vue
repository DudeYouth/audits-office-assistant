<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import { useAiSettingsStore } from "@/stores/aiSettings";
import { pingAiEndpoint } from "@/api/llm";

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: "close"): void }>();

const store = useAiSettingsStore();
const testing = ref(false);
const testMsg = ref("");

onMounted(() => {
  store.hydrate();
});

watch(
  () => props.open,
  (v) => {
    if (v) store.hydrate();
  },
);

function save() {
  store.persist();
  emit("close");
}

async function testConn() {
  testing.value = true;
  testMsg.value = "";
  try {
    await pingAiEndpoint();
    testMsg.value = "连接成功";
  } catch (e) {
    testMsg.value = e instanceof Error ? e.message : String(e);
  } finally {
    testing.value = false;
  }
}
</script>

<template>
  <div v-if="open" class="mask" @click.self="emit('close')">
    <div class="modal" role="dialog" aria-modal="true">
      <header class="hdr">
        <h2>AI 与连接设置</h2>
        <button type="button" class="icon-btn" aria-label="关闭" @click="emit('close')">×</button>
      </header>
      <p class="hint">API Key 仅存本机浏览器。生产环境建议使用自建代理且不存 Key。</p>
      <label class="row">
        <span>Base URL</span>
        <input v-model="store.baseUrl" type="url" placeholder="https://api.deepseek.com" />
      </label>
      <label class="row">
        <span>模型</span>
        <input v-model="store.model" type="text" />
      </label>
      <label class="row chk">
        <input v-model="store.proxyOnly" type="checkbox" />
        <span>仅代理（不在浏览器发送 Authorization）</span>
      </label>
      <label class="row">
        <span>API Key</span>
        <input v-model="store.apiKey" type="password" autocomplete="off" :disabled="store.proxyOnly" />
      </label>
      <div class="row actions">
        <button type="button" class="btn ghost" :disabled="testing" @click="testConn">连通性测试</button>
        <span class="test">{{ testMsg }}</span>
      </div>
      <footer class="ftr">
        <button type="button" class="btn ghost" @click="emit('close')">取消</button>
        <button type="button" class="btn" @click="save">保存</button>
      </footer>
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
  width: min(480px, 94vw);
  background: #fff;
  border-radius: 10px;
  padding: 0 0 12px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
}
.hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #eee;
}
.hdr h2 {
  margin: 0;
  font-size: 16px;
}
.icon-btn {
  border: none;
  background: transparent;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
}
.hint {
  margin: 10px 16px;
  font-size: 12px;
  color: #6b7280;
}
.row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0 16px 10px;
  font-size: 13px;
}
.row input[type="text"],
.row input[type="url"],
.row input[type="password"] {
  padding: 8px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
}
.row.chk {
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.actions {
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.test {
  font-size: 12px;
  color: #374151;
}
.ftr {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 8px 16px 0;
}
.btn {
  border: none;
  border-radius: 6px;
  padding: 8px 14px;
  font-size: 13px;
  cursor: pointer;
  background: #2563eb;
  color: #fff;
}
.btn.ghost {
  background: #e5e7eb;
  color: #111827;
}
.btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
</style>
