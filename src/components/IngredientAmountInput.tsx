import {
  parseIngredientAmount,
  QUICK_FRACTION_CHIPS,
} from '../utils/ingredientAmount';

interface QuickFractionChipsProps {
  value: string;
  onSelect: (chip: string) => void;
  className?: string;
}

export function QuickFractionChips({
  value,
  onSelect,
  className = '',
}: QuickFractionChipsProps) {
  const trimmed = value.trim();
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
      {QUICK_FRACTION_CHIPS.map((chip) => {
        const isSelected = trimmed === chip;
        return (
          <button
            key={chip}
            type="button"
            onClick={() => onSelect(chip)}
            className={`rounded-md border px-2 py-0.5 text-[12px] font-medium leading-tight transition cursor-pointer ${
              isSelected
                ? 'border-[#C84B31] bg-[#C84B31] text-white'
                : 'border-[#E6DDD0] bg-[#FAF7F2] text-[#57534E] hover:border-[#C84B31] hover:text-[#C84B31]'
            }`}
          >
            {chip}
          </button>
        );
      })}
    </div>
  );
}

interface IngredientAmountInputProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export function IngredientAmountInput({
  value,
  onChange,
  required = false,
  placeholder = '1, 1/4, 2/3',
  className = 'w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-2 text-xs text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none',
  ariaLabel = 'Amount',
}: IngredientAmountInputProps) {
  const trimmed = value.trim();
  const isInvalid = trimmed.length > 0 && parseIngredientAmount(trimmed) === null;

  return (
    <input
      type="text"
      inputMode="decimal"
      required={required}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      aria-invalid={isInvalid}
      className={`${className} ${
        isInvalid ? '!border-red-500 focus:!border-red-600' : ''
      }`}
    />
  );
}
