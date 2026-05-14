<script setup lang="ts">
import { computed, inject, nextTick, ref, watch } from "vue";
import { useAiSettingsStore } from "@/stores/aiSettings";
import { useChatStore } from "@/stores/chat";
import { streamChatCompletion } from "@/api/llm";
import { buildSelectionContext } from "@/ai/selectionContext";
import {
  tryApplyOperationsFromAssistant,
  tryParseAssistantTablePayload,
  applyOperationsPayload,
} from "@/ai/applyOperations";
import { univerKey } from "@/spreadsheet/injectionKeys";
import type { ChatMessage } from "@/stores/chat";

const aiSettings = useAiSettingsStore();
const chat = useChatStore();
const bundle = inject(univerKey)!;

const input = ref("");
const streaming = ref(false);
const streamingPreview = ref("");
const abortCtl = ref<AbortController | null>(null);
const lastCompletedAssistant = ref("");
const msgsEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLTextAreaElement | null>(null);

const visibleMessages = computed(() => chat.messages.filter((x) => x.role !== "system"));

const canSend = computed(
  () => !streaming.value && input.value.trim().length > 0 && aiSettings.hydrated,
);

type SelectionPayload = {
  sheetName?: string;
  rangeA1?: string;
  rowCount?: number;
  colCount?: number;
  sample?: unknown;
  note?: string;
  error?: string;
};

function parseSelectionPayload(content: string): SelectionPayload | null {
  try {
    return JSON.parse(content) as SelectionPayload;
  } catch {
    return null;
  }
}

watch(
  () => chat.messages.length,
  async () => {
    await nextTick();
    const el = msgsEl.value;
    if (el) el.scrollTop = el.scrollHeight;
    const last = chat.messages[chat.messages.length - 1];
    if (last?.kind === "selection") {
      inputEl.value?.focus();
    }
  },
);

function isAbortError(e: unknown): boolean {
  if (e instanceof DOMException && e.name === "AbortError") return true;
  if (typeof e === "object" && e !== null && (e as { name?: string }).name === "AbortError") return true;
  return false;
}

async function send() {
  const api = bundle.value?.univerAPI;
  if (!api) return;
  const text = input.value.trim();
  if (!text) return;
  const userContent =
    chat.attachSelection ? `${text}\n\n【当前选区】\n${buildSelectionContext(api)}` : text;
  chat.push("user", text);
  input.value = "";
  streaming.value = true;
  streamingPreview.value = "";
  abortCtl.value = new AbortController();
  const payload: ChatMessage[] = [
    ...chat.messages.filter((m) => m.role === "system"),
    { id: crypto.randomUUID(), role: "user", content: userContent },
  ];
  try {
    await streamChatCompletion(
      payload,
      (chunk) => {
        streamingPreview.value += chunk;
      },
      abortCtl.value.signal,
    );
    const body = streamingPreview.value;
    if (body.length > 0) {
      chat.push("assistant", body);
      lastCompletedAssistant.value = body;
      const wb = api.getActiveWorkbook();
      const sheetName = wb?.getActiveSheet()?.getSheetName() ?? null;
      const parsed = tryParseAssistantTablePayload(body, sheetName);
      if (parsed.ok) {
        const err = applyOperationsPayload(api, parsed.data);
        if (err) chat.push("assistant", `【自动应用失败】\n${err}`);
      }
    }
  } catch (e) {
    if (isAbortError(e)) {
      const partial = streamingPreview.value;
      if (partial.length > 0) {
        chat.push(
          "assistant",
          `${partial}\n\n（已停止，回复未完成；不会自动应用表格。）`,
        );
      } else {
        chat.push("assistant", "（已停止）");
      }
    } else {
      const msg = `【错误】${e instanceof Error ? e.message : String(e)}`;
      chat.push("assistant", msg);
    }
  } finally {
    streaming.value = false;
    streamingPreview.value = "";
    abortCtl.value = null;
  }
}

function stop() {
  abortCtl.value?.abort();
}

function applyLast() {
  const api = bundle.value?.univerAPI;
  if (!api || !lastCompletedAssistant.value) return;
  const err = tryApplyOperationsFromAssistant(api, lastCompletedAssistant.value);
  if (err) window.alert(err);
}

function onClear() {
  chat.clearConversation();
  lastCompletedAssistant.value = "";
}
</script>

<template>
  <div class="ai-panel">
    <div class="ai-head">
      <span>DeepSeek 对话</span>
      <div class="head-chk">
        <label class="chk"><input v-model="chat.attachSelection" type="checkbox" />附带选区</label>
      </div>
    </div>
    <div ref="msgsEl" class="ai-msgs">
      <template v-for="m in visibleMessages" :key="m.id">
        <div v-if="m.kind === 'selection'" class="bubble user selection-card">
          <div class="sel-title">已加入选区</div>
          <template v-for="meta in [parseSelectionPayload(m.content)]" :key="`${m.id}-meta`">
            <div v-if="meta" class="sel-body">
              <div class="sel-meta">
                <div><span class="lbl">工作表</span> {{ meta.sheetName ?? "—" }}</div>
                <div><span class="lbl">区域</span> {{ meta.rangeA1 ?? "—" }}</div>
                <div>
                  <span class="lbl">尺寸</span> {{ meta.rowCount ?? "—" }} × {{ meta.colCount ?? "—" }}
                </div>
              </div>
              <p class="sel-hint">
                sample 最多 20 行。发送新消息时若勾选「附带选区」，仍会附加「当前」选区。
              </p>
              <details class="sel-json">
                <summary>完整 JSON</summary>
                <pre>{{ m.content }}</pre>
              </details>
            </div>
            <div v-else class="sel-fallback">{{ m.content }}</div>
          </template>
        </div>
        <div v-else :class="['bubble', m.role]">
          {{ m.content }}
        </div>
      </template>
      <div v-if="streaming && streamingPreview" class="bubble assistant dim">
        {{ streamingPreview }}
      </div>
    </div>
    <div class="ai-actions" v-if="lastCompletedAssistant">
      <button type="button" class="btn sm" @click="applyLast">尝试应用 JSON 到表格</button>
    </div>
    <textarea
      ref="inputEl"
      v-model="input"
      class="ai-input"
      rows="3"
      placeholder="描述审计操作或提问…"
    />
    <div class="ai-sendrow">
      <button type="button" class="btn" :disabled="!canSend" @click="send">发送</button>
      <button type="button" class="btn ghost" :disabled="!streaming" @click="stop">停止</button>
      <button type="button" class="btn ghost" @click="onClear">清空会话</button>
    </div>
  </div>
</template>

<style scoped>
.ai-panel {
  width: 320px;
  min-width: 280px;
  border-left: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  background: #fafafa;
  height: 100%;
}
.ai-head {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  padding: 8px 10px;
  font-size: 13px;
  font-weight: 600;
  border-bottom: 1px solid #e5e7eb;
}
.head-chk {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.chk {
  font-weight: 400;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
}
.ai-msgs {
  flex: 1;
  overflow: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.bubble {
  font-size: 12px;
  line-height: 1.45;
  padding: 8px 10px;
  border-radius: 8px;
  max-width: 100%;
  white-space: pre-wrap;
  word-break: break-word;
}
.bubble.user {
  align-self: flex-end;
  background: #dbeafe;
}
.bubble.assistant {
  align-self: flex-start;
  background: #fff;
  border: 1px solid #e5e7eb;
}
.bubble.dim {
  opacity: 0.85;
}
.selection-card {
  text-align: left;
  max-width: 100%;
  border: 1px solid #93c5fd;
  background: #eff6ff;
}
.sel-body {
  width: 100%;
}
.sel-title {
  font-weight: 700;
  margin-bottom: 6px;
  color: #1e3a8a;
}
.sel-meta {
  font-size: 11px;
  color: #1f2937;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sel-meta .lbl {
  color: #6b7280;
  margin-right: 4px;
}
.sel-hint {
  margin: 8px 0 0;
  font-size: 10px;
  color: #6b7280;
  line-height: 1.35;
}
.sel-json {
  margin-top: 8px;
  font-size: 11px;
}
.sel-json summary {
  cursor: pointer;
  color: #2563eb;
}
.sel-json pre {
  margin: 6px 0 0;
  max-height: 120px;
  overflow: auto;
  font-size: 10px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  padding: 6px;
  white-space: pre-wrap;
  word-break: break-word;
}
.sel-fallback {
  font-size: 11px;
}
.ai-input {
  margin: 0 8px;
  resize: vertical;
  min-height: 64px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: 8px;
  font-family: inherit;
}
.ai-sendrow {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px;
}
.ai-actions {
  padding: 0 8px 4px;
}
.btn {
  border: none;
  border-radius: 6px;
  padding: 6px 12px;
  font-size: 13px;
  cursor: pointer;
  background: #2563eb;
  color: #fff;
}
.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn.ghost {
  background: #e5e7eb;
  color: #111827;
}
.btn.sm {
  font-size: 12px;
  padding: 4px 8px;
}
</style>
