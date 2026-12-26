import { StoreKey } from "../constant";
import { getClientConfig } from "../config/client";
import { createPersistStore } from "../utils/store";

function formatVersionDate(t: string) {
  const d = new Date(+t);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();

  return [
    year.toString(),
    month.toString().padStart(2, "0"),
    day.toString().padStart(2, "0"),
  ].join("");
}

/**
 * phChat: upstream NextChat periodically polled GitHub for new releases and
 * queried OpenAI billing endpoints. Both are disabled: phChat makes no
 * client-side update checks and uses ENABLE_BALANCE_QUERY=0.
 */
export const useUpdateStore = createPersistStore(
  {
    versionType: "tag" as "date" | "tag",
    lastUpdate: 0,
    version: "unknown",
    remoteVersion: "",
    used: 0,
    subscription: 0,
    lastUpdateUsage: 0,
  },
  (set, get) => ({
    formatVersion(version: string) {
      if (get().versionType === "date") {
        version = formatVersionDate(version);
      }
      return version;
    },

    async getLatestVersion(force = false) {
      const versionType = get().versionType;
      const version =
        versionType === "date"
          ? getClientConfig()?.commitDate
          : getClientConfig()?.version;
      set(() => ({ version, remoteVersion: version }));
    },

    async updateUsage(force = false) {
      // Balance/usage queries are disabled on phChat.
      return;
    },
  }),
  {
    name: StoreKey.Update,
    version: 1,
  },
);
