import type { InjectionKey, ShallowRef } from "vue";
import type { Univer } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";

export type UniverBundle = {
  univer: Univer;
  univerAPI: FUniver;
};

export const univerKey: InjectionKey<ShallowRef<UniverBundle | null>> = Symbol("univer");
