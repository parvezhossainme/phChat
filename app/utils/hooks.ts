import { useMemo } from "react";
import { useAccessStore, useAppConfig } from "../store";
import { collectModelsWithDefaultModel } from "./model";

export function useAllModels() {
  const accessStore = useAccessStore();
  const configStore = useAppConfig();
  const models = useMemo(() => {
    return collectModelsWithDefaultModel(
      configStore.models,
      [configStore.customModels, accessStore.customModels].join(","),
      accessStore.defaultModel,
    );
  }, [
    accessStore.customModels,
    accessStore.defaultModel,
    configStore.customModels,
    configStore.models,
  ]);

  return models;
}

/**
 * Models that can be selected in the UI: only available ones, with the
 * configured default model first.
 */
export function useAvailableModels() {
  const allModels = useAllModels();
  return useMemo(() => {
    const available = allModels.filter((m) => m.available);
    const defaultModel = available.find((m) => m.isDefault);
    if (defaultModel) {
      return [
        defaultModel,
        ...available.filter((m) => m !== defaultModel),
      ];
    }
    return available;
  }, [allModels]);
}
