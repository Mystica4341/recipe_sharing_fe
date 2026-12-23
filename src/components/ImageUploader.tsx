import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Image as ImageIcon, Upload, X } from 'lucide-react';
import type { MediaFolder } from '../api';
import { useLanguage } from '../context/LanguageContext';

interface ImageUploaderProps {
  label: string;
  folder: MediaFolder;
  value: string;
  onChange: (url: string) => void;
  pendingFile: File | null;
  onPendingFileChange: (file: File | null) => void;
  placeholder?: string;
  compact?: boolean;
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function ImageUploader({
  label,
  folder,
  value,
  onChange,
  pendingFile,
  onPendingFileChange,
  placeholder,
  compact = false,
}: ImageUploaderProps) {
  const { lang } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const localPreviewUrl = useMemo(
    () => (pendingFile ? URL.createObjectURL(pendingFile) : null),
    [pendingFile],
  );

  useEffect(() => {
    if (!localPreviewUrl) return;
    return () => {
      URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setError(
        lang === 'vi'
          ? 'Chỉ hỗ trợ tệp ảnh JPEG, PNG, WebP hoặc GIF.'
          : 'Only JPEG, PNG, WebP, or GIF images are supported.',
      );
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError(
        lang === 'vi' ? 'Ảnh vượt quá giới hạn tối đa 5MB.' : 'Image size must not exceed 5MB.',
      );
      return;
    }

    setError(null);
    onPendingFileChange(file);
  };

  const resolvedPreview =
    localPreviewUrl ||
    (value && !value.includes('res.cloudinary.com/demo/') ? value : null);

  const defaultPlaceholder =
    placeholder ??
    (lang === 'vi' ? 'Nhập hoặc dán đường dẫn ảnh...' : 'Enter or paste image URL...');

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <label className="block text-xs font-semibold text-[#57534E]">{label}</label>
          {pendingFile && (
            <span
              data-testid={`image-pending-badge-${folder}`}
              className="inline-flex items-center gap-1 rounded-full bg-[#F8EBDF] px-2 py-0.5 text-[12px] font-semibold text-[#9A421C]"
            >
              <Clock className="h-3 w-3" />
              {lang === 'vi' ? 'Chờ lưu' : 'Pending save'}
            </span>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D9CEBE] bg-[#FAF7F2] px-3 py-1 text-[13px] font-semibold text-[#1C1917] transition hover:border-[#C84B31] hover:text-[#C84B31] cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5 text-[#C84B31]" />
          {pendingFile
            ? lang === 'vi'
              ? 'Đổi ảnh khác'
              : 'Change Image'
            : lang === 'vi'
              ? 'Chọn ảnh'
              : 'Choose Image'}
        </button>
      </div>

      {/* Preview + Manual URL fallback */}
      <div className={`flex items-center gap-3 ${compact ? '' : 'flex-col sm:flex-row'}`}>
        {resolvedPreview ? (
          <div className="relative shrink-0 overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#F2ECE1]">
            <img
              src={resolvedPreview}
              alt="Preview"
              className={compact ? 'h-12 w-12 object-cover' : 'h-20 w-28 object-cover'}
            />
            <button
              type="button"
              onClick={() => {
                onPendingFileChange(null);
                onChange('');
                setError(null);
              }}
              title={lang === 'vi' ? 'Gỡ ảnh' : 'Remove image'}
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#1C1917]/75 text-white hover:bg-red-600 cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          !compact && (
            <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#D6CBBC] bg-[#FAF7F2] text-[#A8A29E]">
              <ImageIcon className="h-5 w-5" />
            </div>
          )
        )}

        <div className="w-full flex-1 space-y-1">
          <input
            type="url"
            data-testid={`image-url-input-${folder}`}
            value={pendingFile ? '' : value}
            onChange={(e) => {
              if (pendingFile) onPendingFileChange(null);
              onChange(e.target.value);
            }}
            placeholder={
              pendingFile
                ? lang === 'vi'
                  ? `Đã chọn: ${pendingFile.name} (sẽ tải lên Cloudinary khi Lưu)`
                  : `Selected: ${pendingFile.name} (uploads on Save)`
                : defaultPlaceholder
            }
            className="w-full rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C84B31] focus:outline-none"
          />
          {pendingFile && (
            <p className="text-[13px] text-[#78716C]">
              {pendingFile.name} · {(pendingFile.size / 1024).toFixed(0)} KB —{' '}
              {lang === 'vi'
                ? 'chỉ tải lên Cloudinary khi bạn bấm Lưu.'
                : 'will upload to Cloudinary only when you click Save.'}
            </p>
          )}
        </div>
      </div>

      {error && <p className="text-[13px] font-medium text-red-600">{error}</p>}
    </div>
  );
}
