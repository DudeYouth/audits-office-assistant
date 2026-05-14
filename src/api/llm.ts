import { useAiSettingsStore } from "@/stores/aiSettings";
import type { ChatMessage } from "@/stores/chat";

function buildHeaders(settings: ReturnType<typeof useAiSettingsStore>): HeadersInit {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (!settings.proxyOnly && settings.apiKey.trim()) {
    h.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }
  return h;
}

export async function streamChatCompletion(
  messages: ChatMessage[],
  onDelta: (chunk: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const settings = useAiSettingsStore();
  const body = {
    model: settings.model,
    messages: messages.map(({ role, content }) => ({ role, content })),
    stream: true,
  };
  const res = await fetch(settings.chatEndpoint, {
    method: "POST",
    headers: buildHeaders(settings),
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => "");
    throw new Error(`请求失败 ${res.status}: ${t || res.statusText}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const s = line.trim();
      if (!s.startsWith("data:")) continue;
      const data = s.slice(5).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data) as {
          choices?: { delta?: { content?: string } }[];
        };
        const piece = json.choices?.[0]?.delta?.content;
        if (piece) onDelta(piece);
      } catch {
        /* ignore partial json */
      }
    }
  }
}

export async function pingAiEndpoint(signal?: AbortSignal): Promise<void> {
  const settings = useAiSettingsStore();
  const res = await fetch(settings.chatEndpoint, {
    method: "POST",
    headers: buildHeaders(settings),
    body: JSON.stringify({
      model: settings.model,
      messages: [{ role: "user", content: "ping" }],
      max_tokens: 1,
    }),
    signal,
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`连通性检查失败 ${res.status}: ${t || res.statusText}`);
  }
}
