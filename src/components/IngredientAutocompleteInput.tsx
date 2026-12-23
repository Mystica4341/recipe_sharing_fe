import { useMemo, useRef, useState } from 'react';
import type { IngredientDictionaryItem } from '../types/models';

interface IngredientAutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectSuggestion?: (item: IngredientDictionaryItem) => void;
  dictionary: IngredientDictionaryItem[];
  placeholder?: string;
  required?: boolean;
  className?: string;
}

function normalizeVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

export function IngredientAutocompleteInput({
  value,
  onChange,
  onSelectSuggestion,
  dictionary,
  placeholder,
  required = false,
  className = '',
}: IngredientAutocompleteInputProps) {
  const [open, setOpen] = useState(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const suggestions = useMemo(() => {
    const q = normalizeVietnamese(value);
    if (!q) return dictionary.slice(0, 6);
    return dictionary
      .filter(
        (item) =>
          normalizeVietnamese(item.name).includes(q) ||
          normalizeVietnamese(item.category ?? '').includes(q),
      )
      .slice(0, 6);
  }, [value, dictionary]);

  return (
    <div className="relative">
      <input
        type="text"
        required={required}
        value={value}
        onFocus={() => {
          if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
          setOpen(true);
        }}
        onBlur={() => {
          blurTimerRef.current = setTimeout(() => setOpen(false), 160);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        className={className}
        autoComplete="off"
      />

      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 z-30 mt-1 max-h-52 overflow-y-auto rounded-xl border border-[#E6DDD0] bg-white py-1 shadow-lg">
          {suggestions.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(item.name);
                  onSelectSuggestion?.(item);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition hover:bg-[#FAF7F2] cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[#1C1917]">{item.name}</span>
                  {item.category && (
                    <span className="ml-2 text-[10px] text-[#78716C]">{item.category}</span>
                  )}
                </div>
                <span className="shrink-0 rounded-full bg-[#F2ECE1] px-2 py-0.5 text-[10px] font-semibold text-[#57534E]">
                  {item.defaultUnit}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
