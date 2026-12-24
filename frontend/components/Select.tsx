"use client";

/*
 * The panel's select, Speys Business' (`speys-business/frontend/components/ui/select.tsx`; the browser's `<select>` was
 * "çok çirkin", 28 November 2026). Written like `<select>`: `<option>` children, `value`, `onChange`
 * (`e.target.value`); `className` goes to the box. The list opens in the panel's colours; the chosen one is marked,
 * hover only a light tone. Keys: arrows, Home / End, jumping by letter, Enter, Esc.
 */

import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { CaretDown, Check } from "@phosphor-icons/react";
const cn = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

type Option = { value: string; label: React.ReactNode; text: string; disabled: boolean };

const textOf = (node: React.ReactNode): string =>
  React.Children.toArray(node)
    .map((n) => (typeof n === "string" || typeof n === "number" ? String(n) : React.isValidElement<{ children?: React.ReactNode }>(n) ? textOf(n.props.children) : ""))
    .join("");

function collect(children: React.ReactNode, out: Option[]) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement<{ value?: string | number; disabled?: boolean; children?: React.ReactNode }>(child)) return;
    if (child.type === "option") {
      const text = textOf(child.props.children);
      out.push({ value: child.props.value === undefined ? text : String(child.props.value), label: child.props.children, text, disabled: !!child.props.disabled });
    } else if (child.type === React.Fragment || child.type === "optgroup") collect(child.props.children, out);
  });
}

type SelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "multiple" | "size"> & {
  /** The open list's class (its width, say). */
  listClassName?: string;
};

export function Select({ value, defaultValue, onChange, children, className, listClassName, disabled, required, name, id, title, ...aria }: SelectProps) {
  const options = React.useMemo(() => {
    const out: Option[] = [];
    collect(children, out);
    return out;
  }, [children]);

  const [inner, setInner] = React.useState(defaultValue === undefined ? undefined : String(defaultValue));
  const current = value === undefined ? inner : String(value);
  // Like the browser's select: a value not among the options shows the first one.
  const selected = options.find((o) => o.value === current) ?? options[0];

  const [open, setOpen] = React.useState(false);
  const listRef = React.useRef<HTMLDivElement>(null);
  const typed = React.useRef({ text: "", at: 0 });

  const pick = (option: Option) => {
    setOpen(false);
    if (option.value === selected?.value) return;
    if (value === undefined) setInner(option.value);
    const target = { value: option.value, name };
    onChange?.({ target, currentTarget: target } as unknown as React.ChangeEvent<HTMLSelectElement>);
  };

  const items = () => Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]:not(:disabled)') ?? []);

  const onListKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    if (e.key === "ArrowDown") next = list[Math.min(list.length - 1, at + 1)];
    else if (e.key === "ArrowUp") next = list[Math.max(0, at - 1)];
    else if (e.key === "Home") next = list[0];
    else if (e.key === "End") next = list[list.length - 1];
    else if (e.key === "Tab") {
      e.preventDefault();
      setOpen(false);
      return;
    } else if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
      // Jumping by letter: letters typed within a second join up.
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 1000 ? typed.current.text : "") + e.key.toLocaleLowerCase("tr"), at: now };
      next = list.find((el) => (el.dataset.text ?? "").startsWith(typed.current.text));
      if (!next) return;
    } else return;
    e.preventDefault();
    next?.focus();
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(o) => !disabled && setOpen(o)}>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          id={id}
          title={title}
          disabled={disabled}
          {...(aria as React.AriaAttributes)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
            }
          }}
          className={cn("rounded-xl border border-app-border bg-app-bg px-3 py-2 text-left text-sm text-app-text outline-none focus-visible:border-app-muted cursor-pointer disabled:cursor-default disabled:opacity-60", className)}
        >
          <span className="flex w-full min-w-0 items-center justify-between gap-2">
            <span className="min-w-0 truncate">{selected?.label}</span>
            <CaretDown size={12} weight="bold" className={`shrink-0 text-app-muted transition-transform ${open ? "rotate-180" : ""}`} />
          </span>
        </button>
      </PopoverPrimitive.Trigger>
      {(name || required) && (
        // An invisible field carrying the value, for forms and `required`.
        <input
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          required={required}
          value={selected?.value ?? ""}
          onChange={() => {}}
          className="pointer-events-none absolute h-px w-px opacity-0"
        />
      )}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            const list = items();
            (list.find((el) => el.getAttribute("aria-selected") === "true") ?? list[0])?.focus();
          }}
          className={cn(
            // Above the windows (`Modal`, z 6000) and the side panel: a select inside one opens over it.
            "z-[7000] min-w-[max(10rem,var(--radix-popover-trigger-width))] max-w-[min(26rem,calc(100vw-1rem))] rounded-xl border border-app-border bg-app-surface p-1 text-app-text shadow-xl outline-none",
            listClassName,
          )}
        >
          <div ref={listRef} role="listbox" onKeyDown={onListKey} className="max-h-[min(20rem,var(--radix-popover-content-available-height))] overflow-y-auto">
            {options.map((option, i) => {
              const isSelected = option.value === selected?.value;
              return (
                <button
                  key={`${option.value}-${i}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={option.disabled}
                  data-text={option.text.toLocaleLowerCase("tr")}
                  onClick={() => pick(option)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] outline-none cursor-pointer hover:bg-app-surface-muted focus-visible:bg-app-surface-muted disabled:cursor-default disabled:opacity-40 ${
                    isSelected ? "font-semibold text-app-text" : "font-medium text-app-muted"
                  }`}
                >
                  <span className="min-w-0 break-words">{option.label}</span>
                  {isSelected && <Check size={13} weight="bold" className="shrink-0 text-brand" />}
                </button>
              );
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
