"use client";

import { useRef, type KeyboardEvent } from "react";

// Un onglet : identifiant stable et libellé visible.
export interface TabItem {
  id: string;
  label: string;
}

// Props des onglets : liste, onglet actif et changement demandé.
export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  label: string;
}

// Onglets en choix segmenté, accessibles : une seule étiquette de tabulation, flèches pour naviguer.
// Pourquoi tabIndex -1 sauf l'actif : la séquence de tabulation reste courte, comme le veut le motif ARIA.
export function Tabs({ items, activeId, onChange, label }: TabsProps) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  // Pourquoi les flèches seulement : Tab doit quitter la barre, les flèches circulent entre les onglets.
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null;
    if (event.key === "ArrowRight") {
      next = (index + 1) % items.length;
    } else if (event.key === "ArrowLeft") {
      next = (index - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = items.length - 1;
    }
    if (next === null) {
      return;
    }
    event.preventDefault();
    onChange(items[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className="bg-shell-active flex w-fit max-w-full flex-wrap p-1"
    >
      {items.map((item, index) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`focus-visible:outline-signal px-4 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
              selected
                ? "bg-lagoon text-paper"
                : "text-graphite hover:bg-paper/60"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
