export interface CulinaryUnitGroup {
  labelVi: string;
  labelEn: string;
  units: ReadonlyArray<{ value: string; labelVi: string; labelEn: string }>;
}

export const CULINARY_UNIT_GROUPS: readonly CulinaryUnitGroup[] = [
  {
    labelVi: 'Khối lượng',
    labelEn: 'Weight',
    units: [
      { value: 'g', labelVi: 'g (gram)', labelEn: 'g (gram)' },
      { value: 'kg', labelVi: 'kg (kilogram)', labelEn: 'kg (kilogram)' },
      { value: 'mg', labelVi: 'mg', labelEn: 'mg' },
      { value: 'oz', labelVi: 'oz (ounce)', labelEn: 'oz (ounce)' },
      { value: 'lb', labelVi: 'lb (pound)', labelEn: 'lb (pound)' },
    ],
  },
  {
    labelVi: 'Thể tích & Chất lỏng',
    labelEn: 'Volume & Liquid',
    units: [
      { value: 'ml', labelVi: 'ml (mililít)', labelEn: 'ml (milliliter)' },
      { value: 'lít', labelVi: 'lít (L)', labelEn: 'L (liter)' },
      { value: 'cup', labelVi: 'cup (cốc đong ~240ml)', labelEn: 'cup (~240ml)' },
      { value: 'fl oz', labelVi: 'fl oz', labelEn: 'fl oz' },
    ],
  },
  {
    labelVi: 'Muỗng / Thìa & Gia vị',
    labelEn: 'Spoons & Seasoning',
    units: [
      { value: 'muỗng cà phê', labelVi: 'muỗng cà phê (tsp)', labelEn: 'tsp (teaspoon)' },
      { value: 'muỗng canh', labelVi: 'muỗng canh (tbsp)', labelEn: 'tbsp (tablespoon)' },
      { value: 'nhúm', labelVi: 'nhúm (pinch)', labelEn: 'pinch' },
      { value: 'giọt', labelVi: 'giọt (drop)', labelEn: 'drop' },
      { value: 'vừa đủ', labelVi: 'vừa đủ (to taste)', labelEn: 'to taste' },
    ],
  },
  {
    labelVi: 'Rau củ & Đơn vị đếm',
    labelEn: 'Produce & Count',
    units: [
      { value: 'củ', labelVi: 'củ (khoai tây, hành, tỏi...)', labelEn: 'bulb / root' },
      { value: 'quả', labelVi: 'quả (trứng, cà chua, chanh...)', labelEn: 'piece / fruit' },
      { value: 'trái', labelVi: 'trái', labelEn: 'fruit' },
      { value: 'tép', labelVi: 'tép (tỏi, hành)', labelEn: 'clove' },
      { value: 'nhánh', labelVi: 'nhánh (hành, thảo mộc)', labelEn: 'sprig / stalk' },
      { value: 'cây', labelVi: 'cây (sả, hành boa-rô)', labelEn: 'stalk' },
      { value: 'bó', labelVi: 'bó (rau)', labelEn: 'bunch' },
      { value: 'lá', labelVi: 'lá (nguyệt quế, húng quế)', labelEn: 'leaf' },
      { value: 'lát', labelVi: 'lát (slice)', labelEn: 'slice' },
      { value: 'miếng', labelVi: 'miếng', labelEn: 'piece' },
      { value: 'khúc', labelVi: 'khúc', labelEn: 'chunk' },
      { value: 'viên', labelVi: 'viên', labelEn: 'ball / cube' },
      { value: 'con', labelVi: 'con (tôm, cá, gà...)', labelEn: 'whole' },
      { value: 'cái', labelVi: 'cái / chiếc', labelEn: 'piece' },
      { value: 'phần', labelVi: 'phần', labelEn: 'portion' },
    ],
  },
  {
    labelVi: 'Chén bát & Đóng gói',
    labelEn: 'Bowls & Packages',
    units: [
      { value: 'chén', labelVi: 'chén', labelEn: 'small bowl' },
      { value: 'bát', labelVi: 'bát / tô', labelEn: 'bowl' },
      { value: 'gói', labelVi: 'gói', labelEn: 'pack' },
      { value: 'hộp', labelVi: 'hộp', labelEn: 'box / carton' },
      { value: 'lon', labelVi: 'lon', labelEn: 'can' },
      { value: 'chai', labelVi: 'chai', labelEn: 'bottle' },
      { value: 'hũ', labelVi: 'hũ / lọ', labelEn: 'jar' },
      { value: 'ổ', labelVi: 'ổ (bánh mì)', labelEn: 'loaf' },
    ],
  },
];

export const ALL_PRESET_UNIT_VALUES = new Set(
  CULINARY_UNIT_GROUPS.flatMap((group) => group.units.map((u) => u.value)),
);
