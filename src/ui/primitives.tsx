/**
 * Thin wrappers around Base UI's unstyled primitives, themed in styles.css. Base UI handles
 * focus, keyboard operation, dismissal and positioning; the look is ours.
 */
import { Menu } from '@base-ui/react/menu';
import { Select } from '@base-ui/react/select';
import { Tooltip } from '@base-ui/react/tooltip';
import type { ReactElement, ReactNode } from 'react';

/** Line icons drawn on a 16 px grid with a 1.5 stroke, coloured by the text around them. */
const ICONS = {
  chevron: 'M4.5 6.5 8 10l3.5-3.5',
  check: 'm3.5 8.5 3 3 6-7',
  more: 'M3.5 8h.01M8 8h.01M12.5 8h.01',
  sliders: 'M3 5h6m3 0h1M3 11h1m3 0h6M10.5 3.5v3M5.5 9.5v3',
} as const;

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      className="icon"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'more' ? 2.4 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** A select drawn as an entry on the form: the value, then a small chevron. */
export function Picker<T extends string | number>({
  value,
  options,
  onChange,
  name,
}: {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
  name: string;
}) {
  return (
    <Select.Root
      items={options.map((o) => ({ value: o.value, label: o.label }))}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange(next as T);
      }}
    >
      <Select.Trigger className="picker" aria-label={name}>
        <Select.Value className="picker-value" />
        <Select.Icon className="picker-icon">
          <Icon name="chevron" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner className="layer" sideOffset={6} alignItemWithTrigger={false}>
          <Select.Popup className="popup list">
            <Select.List>
              {options.map((o) => (
                <Select.Item key={String(o.value)} value={o.value} className="list-item">
                  <Select.ItemIndicator className="list-mark">
                    <Icon name="check" />
                  </Select.ItemIndicator>
                  <Select.ItemText>{o.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

/** A short hint on hover or keyboard focus, with an optional key to press. */
export function Tip({
  label,
  keys,
  children,
}: {
  label: string;
  keys?: string;
  children: ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner className="layer" sideOffset={8}>
          <Tooltip.Popup className="tip">
            {label}
            {keys && <kbd>{keys}</kbd>}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export const TipProvider = Tooltip.Provider;

/** A menu of actions opened from a quiet button. */
export function ActionMenu({
  label,
  trigger,
  className,
  children,
}: {
  label: string;
  trigger: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger className={className ?? 'quiet menu-trigger'} aria-label={label}>
        {trigger}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="layer" sideOffset={6} align="end">
          <Menu.Popup className="popup list">{children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function MenuItem({
  onClick,
  children,
  hint,
  id,
}: {
  onClick: () => void;
  children: ReactNode;
  hint?: string;
  /** Marks the item for tests and scripts (`data-item`). */
  id?: string;
}) {
  return (
    <Menu.Item className="list-item" onClick={onClick} data-item={id}>
      <span className="list-label">{children}</span>
      {hint && <span className="list-hint">{hint}</span>}
    </Menu.Item>
  );
}

export function MenuGroupLabel({ children }: { children: ReactNode }) {
  return <div className="list-heading">{children}</div>;
}
