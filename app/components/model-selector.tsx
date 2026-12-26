import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import clsx from "clsx";
import { getPhChatModel } from "../config/phchat";
import Locale from "../locales";
import RobotIcon from "../icons/robot.svg";
import styles from "./model-selector.module.scss";

type Tier = "free" | "agent-pass" | "other";

type SelectableModel = {
  name: string;
  displayName?: string;
  available?: boolean;
  isDefault?: boolean;
  provider?: { providerName?: string };
};

type ModelItem = {
  key: string;
  name: string;
  providerName: string;
  displayName: string;
  label: string;
  tier: Tier;
  vision: boolean;
  reasoning: boolean;
  isDefault?: boolean;
};

function toModelItem(model: SelectableModel): ModelItem {
  const providerName = model?.provider?.providerName ?? "OpenAI";
  const displayName = model.displayName ?? model.name;
  const meta = getPhChatModel(model.name);

  let tier: Tier = "other";
  let label = displayName;

  if (meta) {
    tier = meta.tier === "free" ? "free" : "agent-pass";
    label = meta.label;
  } else if (/\(free\)/i.test(displayName)) {
    tier = "free";
    label = displayName.replace(/\s*\(free\)\s*/i, "").trim();
  } else if (/\(agent pass\)/i.test(displayName)) {
    tier = "agent-pass";
    label = displayName.replace(/\s*\(agent pass\)\s*/i, "").trim();
  }

  return {
    key: `${model.name}@${providerName}`,
    name: model.name,
    providerName,
    displayName,
    label: label || model.name,
    tier,
    vision: meta?.vision ?? false,
    reasoning: meta?.reasoning ?? false,
    isDefault: model.isDefault,
  };
}

function ChevronIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
      <path
        d="M2.5 4.25 6 7.75l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="m10.5 10.5 3 3"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="m3 8.5 3.2 3.2L13 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModelSelector(props: {
  models: SelectableModel[];
  currentModel: string;
  currentProviderName: string;
  onSelect: (modelName: string, providerName: string) => void;
}) {
  const { models, currentModel, currentProviderName, onSelect } = props;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const items = useMemo(() => models.map(toModelItem), [models]);

  const currentKey = useMemo(() => {
    const exact = items.find(
      (m) =>
        m.name === currentModel &&
        m.providerName === currentProviderName,
    );
    if (exact) return exact.key;
    return items.find((m) => m.name === currentModel)?.key ?? null;
  }, [items, currentModel, currentProviderName]);

  const currentItem = useMemo(
    () => items.find((m) => m.key === currentKey) ?? null,
    [items, currentKey],
  );

  const tierLabel = useCallback((tier: Tier) => {
    if (tier === "free") return Locale.Chat.ModelSelector.Free;
    if (tier === "agent-pass") return Locale.Chat.ModelSelector.AgentPass;
    return "";
  }, []);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? items.filter((m) =>
          [m.label, m.name, m.displayName, m.providerName]
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
      : items;

    const free = filtered.filter((m) => m.tier === "free");
    const agent = filtered.filter((m) => m.tier === "agent-pass");
    const other = filtered.filter((m) => m.tier === "other");

    return [
      { tier: "free" as Tier, title: Locale.Chat.ModelSelector.Free, items: free },
      {
        tier: "agent-pass" as Tier,
        title: Locale.Chat.ModelSelector.AgentPass,
        items: agent,
      },
      {
        tier: "other" as Tier,
        title: Locale.Chat.ModelSelector.Other,
        items: other,
      },
    ].filter((s) => s.items.length > 0);
  }, [items, query]);

  const ordered = useMemo(
    () => sections.flatMap((s) => s.items),
    [sections],
  );

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setHighlightedKey(null);
  }, []);

  const openDropdown = useCallback(() => {
    setQuery("");
    setHighlightedKey(currentKey ?? items[0]?.key ?? null);
    setOpen(true);
  }, [currentKey, items]);

  const selectItem = useCallback(
    (item: ModelItem) => {
      onSelect(item.name, item.providerName);
      close();
      triggerRef.current?.focus();
    },
    [onSelect, close],
  );

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (
        wrapperRef.current &&
        target &&
        !wrapperRef.current.contains(target)
      ) {
        close();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open, close]);

  // Focus the search box when opening.
  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => {
      searchRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  // Keep the highlighted option visible.
  useEffect(() => {
    if (!open || !highlightedKey) return;
    optionRefs.current[highlightedKey]?.scrollIntoView({
      block: "nearest",
    });
  }, [open, highlightedKey]);

  const moveHighlight = useCallback(
    (delta: number) => {
      if (ordered.length === 0) return;
      const index = ordered.findIndex((m) => m.key === highlightedKey);
      const next =
        index === -1
          ? delta > 0
            ? 0
            : ordered.length - 1
          : (index + delta + ordered.length) % ordered.length;
      setHighlightedKey(ordered[next].key);
    },
    [ordered, highlightedKey],
  );

  const onSearchKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveHighlight(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (ordered.length) setHighlightedKey(ordered[0].key);
    } else if (event.key === "End") {
      event.preventDefault();
      if (ordered.length) {
        setHighlightedKey(ordered[ordered.length - 1].key);
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = ordered.find((m) => m.key === highlightedKey);
      if (item) selectItem(item);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
      triggerRef.current?.focus();
    }
  };

  const triggerLabel = currentItem?.label ?? currentModel;
  const triggerTier = currentItem?.tier ?? "other";

  return (
    <div
      className={styles["wrapper"]}
      ref={wrapperRef}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          close();
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={styles["trigger"]}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${Locale.Chat.ModelSelector.Select}: ${triggerLabel}`}
        title={currentItem?.displayName ?? triggerLabel}
        onClick={() => {
          if (open) {
            close();
          } else {
            openDropdown();
          }
        }}
      >
        <span className={styles["trigger-icon"]}>
          <RobotIcon />
        </span>
        <span className={styles["trigger-label"]}>{triggerLabel}</span>
        {triggerTier !== "other" ? (
          <span
            className={clsx(
              styles["tier"],
              triggerTier === "free"
                ? styles["tier-free"]
                : styles["tier-agent"],
            )}
          >
            {tierLabel(triggerTier)}
          </span>
        ) : null}
        <span
          className={clsx(styles["chevron"], {
            [styles["chevron-open"]]: open,
          })}
        >
          <ChevronIcon />
        </span>
      </button>

      {open && (
        <div
          className={styles["popover"]}
          role="dialog"
          aria-label={Locale.Chat.ModelSelector.Select}
        >
          <div className={styles["search"]}>
            <span className={styles["search-icon"]}>
              <SearchIcon />
            </span>
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.currentTarget.value);
                setHighlightedKey(null);
              }}
              onKeyDown={onSearchKeyDown}
              placeholder={Locale.Chat.ModelSelector.Placeholder}
              aria-label={Locale.Chat.ModelSelector.Placeholder}
              autoComplete="off"
              spellCheck={false}
            />
            {query ? (
              <button
                type="button"
                className={styles["search-clear"]}
                aria-label={Locale.Chat.ModelSelector.Clear}
                onClick={() => {
                  setQuery("");
                  setHighlightedKey(null);
                  searchRef.current?.focus();
                }}
              >
                ×
              </button>
            ) : null}
          </div>

          <div className={styles["list"]} role="listbox">
            {ordered.length === 0 ? (
              <div className={styles["empty"]}>
                {Locale.Chat.ModelSelector.NoModels}
              </div>
            ) : (
              sections.map((section) => (
                <div
                  key={section.tier}
                  className={styles["section"]}
                  role="group"
                  aria-label={section.title}
                >
                  <div className={styles["section-title"]}>
                    {section.title}
                    <span className={styles["section-count"]}>
                      {section.items.length}
                    </span>
                  </div>
                  {section.items.map((item) => {
                    const active = item.key === currentKey;
                    const highlighted = item.key === highlightedKey;
                    return (
                      <button
                        key={item.key}
                        ref={(el) => {
                          optionRefs.current[item.key] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={clsx(styles["option"], {
                          [styles["option-active"]]: active,
                          [styles["option-highlighted"]]: highlighted,
                        })}
                        onMouseEnter={() => setHighlightedKey(item.key)}
                        onClick={() => selectItem(item)}
                      >
                        <span className={styles["option-main"]}>
                          <span className={styles["option-label"]}>
                            {item.label}
                            {item.isDefault ? (
                              <span className={styles["default-dot"]}>
                                •
                              </span>
                            ) : null}
                          </span>
                          <span className={styles["option-id"]}>
                            {item.name}
                          </span>
                        </span>
                        <span className={styles["option-meta"]}>
                          {item.vision ? (
                            <span className={styles["tag"]}>
                              {Locale.Chat.ModelSelector.Vision}
                            </span>
                          ) : null}
                          {item.reasoning ? (
                            <span className={styles["tag"]}>
                              {Locale.Chat.ModelSelector.Reasoning}
                            </span>
                          ) : null}
                          {active ? (
                            <span className={styles["check"]}>
                              <CheckIcon />
                            </span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          <div className={styles["footer"]}>
            <span>{Locale.Chat.ModelSelector.Footer}</span>
            <span>{ordered.length}</span>
          </div>
        </div>
      )}
    </div>
  );
}
