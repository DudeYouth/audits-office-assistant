import type { FUniver } from "@univerjs/core/facade";
import { useChatStore } from "@/stores/chat";

export function registerAiSelectionContextMenu(
  univerAPI: FUniver,
  getApi: () => FUniver | null,
): void {
  univerAPI
    .createMenu({
      id: "audit-assistant-ai-add-selection",
      title: "将选区加入 AI 对话",
      action: () => {
        useChatStore().pushSelectionFromApi(getApi);
      },
    })
    .appendTo(["contextMenu.mainArea", "contextMenu.others"]);
}
