import { defineStore } from "pinia";
import { computed, ref } from "vue";

const STORAGE_KEY = "auditsAssistant.aiSettings.v1";

export type AiSettings = {
  baseUrl: string;
  model: string;
  apiKey: string;
  proxyOnly: boolean;
};

const defaults: AiSettings = {
  baseUrl: "https://api.deepseek.com",
  model: "deepseek-chat",
  apiKey: "",
  proxyOnly: false,
};

function load(): AiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...defaults };
    const o = JSON.parse(raw) as Partial<AiSettings & { autoApplyOperations?: boolean }>;
    const { autoApplyOperations: _drop, ...rest } = o;
    return { ...defaults, ...rest };
  } catch {
    return { ...defaults };
  }
}

export const useAiSettingsStore = defineStore("aiSettings", () => {
  const baseUrl = ref("");
  const model = ref("");
  const apiKey = ref("");
  const proxyOnly = ref(false);
  const hydrated = ref(false);

  function hydrate() {
    const s = load();
    baseUrl.value = s.baseUrl;
    model.value = s.model;
    apiKey.value = s.apiKey;
    proxyOnly.value = s.proxyOnly;
    hydrated.value = true;
  }

  function persist() {
    const payload: AiSettings = {
      baseUrl: baseUrl.value.trim() || defaults.baseUrl,
      model: model.value.trim() || defaults.model,
      apiKey: apiKey.value,
      proxyOnly: proxyOnly.value,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  const chatEndpoint = computed(() => {
    const root = (baseUrl.value || defaults.baseUrl).replace(/\/+$/, "");
    return `${root}/v1/chat/completions`;
  });

  return {
    baseUrl,
    model,
    apiKey,
    proxyOnly,
    hydrated,
    chatEndpoint,
    hydrate,
    persist,
  };
});
