import { defineStore } from "pinia";
import { ref } from "vue";
import type { FUniver } from "@univerjs/core/facade";
import { buildSelectionContext } from "@/ai/selectionContext";

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessageKind = "text" | "selection";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  kind?: ChatMessageKind;
};

export const useChatStore = defineStore("chat", () => {
  const messages = ref<ChatMessage[]>([
    {
      id: "sys-1",
      role: "system",
      content:
        "你是审计表格助手。用户可能附带选区说明；也可能发送仅含 JSON 的「选区快照」消息（由右键加入）。\n" +
        "若要让程序自动把数据写入表格，助手回复中须包含可执行 JSON：优先使用 `{\"version\":1,\"operations\":[...]}`（单条 ```json 代码块）。不要只回复与「选区快照」相同结构的 JSON 而无 `operations`；若误用选区格式，至少须含 `rangeA1` 与二维 `sample` 才会被推断为一次 `setValues`。\n" +
        "operations 按顺序执行；先插入行列再写 range。setValues / setValue 中 null、undefined 与空字符串 \"\" 均表示写入空单元格。\n" +
        "允许的 op：setValues、setValue、insertRowsBefore、insertColumnsBefore、merge、breakMerge。\n" +
        "示例：\n```json\n{\"version\":1,\"operations\":[{\"op\":\"setValues\",\"range\":\"A1:B2\",\"values\":[[1,2],[3,4]]}]}\n```",
    },
  ]);
  const attachSelection = ref(true);

  function push(role: ChatRole, content: string, kind: ChatMessageKind = "text") {
    messages.value.push({
      id: crypto.randomUUID(),
      role,
      content,
      kind,
    });
  }

  function pushSelectionFromApi(getApi: () => FUniver | null) {
    const api = getApi();
    if (!api) {
      push("assistant", "【提示】当前无法访问表格，请稍后重试。");
      return;
    }
    const raw = buildSelectionContext(api);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      push("assistant", "【提示】选区读取失败。");
      return;
    }
    if (parsed.error === "no_workbook") {
      push("assistant", "【提示】没有活动工作簿。");
      return;
    }
    if (parsed.note === "no_active_range") {
      push("assistant", "【提示】请先在工作表中选中一块区域，再使用右键加入对话。");
      return;
    }
    messages.value.push({
      id: crypto.randomUUID(),
      role: "user",
      kind: "selection",
      content: raw,
    });
  }

  function clearConversation() {
    messages.value = messages.value.filter((m) => m.role === "system");
  }

  return { messages, attachSelection, push, pushSelectionFromApi, clearConversation };
});
