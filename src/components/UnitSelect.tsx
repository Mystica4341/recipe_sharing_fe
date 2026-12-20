import { useState } from 'react';
import { ALL_PRESET_UNIT_VALUES, CULINARY_UNIT_GROUPS } from '../constants/culinaryUnits';
import { useLanguage } from '../context/LanguageContext';

interface UnitSelectProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

const CUSTOM_SENTINEL = '__custom__';

export function UnitSelect({ value, onChange, className = '' }: UnitSelectProps) {
  const { lang } = useLanguage();
  const isPreset = ALL_PRESET_UNIT_VALUES.has(value);
  const [customMode, setCustomMode] = useState(!isPreset && value.trim().length > 0);

  const selectValue = customMode || (!isPreset && value.trim().length > 0) ? CUSTOM_SENTINEL : value;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <select
        aria-label={lang === 'vi' ? 'Đơn vị đo' : 'Measurement unit'}
        value={selectValue}
        onChange={(e) => {
          const next = e.target.value;
          if (next === CUSTOM_SENTINEL) {
            setCustomMode(true);
            if (ALL_PRESET_UNIT_VALUES.has(value)) {
              onChange('');
            }
          } else {
            setCustomMode(false);
            onChange(next);
          }
        }}
        className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-2 text-xs text-[#1C1917] focus:border-[#C84B31] focus:bg-white focus:outline-none"
      >
        {CULINARY_UNIT_GROUPS.map((group) => (
          <optgroup key={group.labelEn} label={lang === 'vi' ? group.labelVi : group.labelEn}>
            {group.units.map((unit) => (
              <option key={unit.value} value={unit.value}>
                {lang === 'vi' ? unit.labelVi : unit.labelEn}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={CUSTOM_SENTINEL}>
          {lang === 'vi' ? '✎ Khác (tự nhập)...' : '✎ Custom unit...'}
        </option>
      </select>

      {selectValue === CUSTOM_SENTINEL && (
        <input
          type="text"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={lang === 'vi' ? 'Nhập đơn vị...' : 'Enter unit...'}
          className="w-full rounded-lg border border-[#C84B31]/60 bg-white px-2.5 py-1.5 text-xs text-[#1C1917] focus:border-[#C84B31] focus:outline-none"
        />
      )}
    </div>
  );
}
