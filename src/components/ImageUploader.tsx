import { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { getErrorMessage, mediaApi, type MediaFolder } from '../api';

interface ImageUploaderProps {
  label: string;
  folder: MediaFolder;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  compact?: boolean;
}

const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export function ImageUploader({
  label,
  folder,
  value,
  onChange,
  placeholder = 'Nhập hoặc dán đường dẫn ảnh...',
  compact = false,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Chỉ hỗ trợ tệp ảnh (JPEG, PNG, WebP, GIF).');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError('Ảnh vượt quá giới hạn 5MB.');
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const uploaded = await mediaApi.uploadImage(file, folder);
      onChange(uploaded.url);
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải ảnh lên Cloudinary.'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#57534E]">{label}</label>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D9CEBE] bg-[#FAF7F2] px-3 py-1 text-[11px] font-semibold text-[#1C1917] transition hover:border-[#C84B31] hover:text-[#C84B31] disabled:opacity-50 cursor-pointer"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C84B31]" />
          ) : (
            <Upload className="h-3.5 w-3.5 text-[#C84B31]" />
          )}
          {uploading ? 'Đang tải...' : 'Upload Cloudinary'}
        </button>
      </div>

      {/* Preview + Manual URL fallback */}
      <div className={`flex items-center gap-3 ${compact ? '' : 'flex-col sm:flex-row'}`}>
        {value && !value.includes('res.cloudinary.com/demo/') ? (
          <div className="relative shrink-0 overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#F2ECE1]">
            <img
              src={value}
              alt="Preview"
              className={compact ? 'h-12 w-12 object-cover' : 'h-20 w-28 object-cover'}
            />
            <button
              type="button"
              onClick={() => onChange('')}
              title="Remove image"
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

        <input
          type="url"
          data-testid={`image-url-input-${folder}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full flex-1 rounded-xl border border-[#E6DDD0] bg-white px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#C84B31] focus:outline-none"
        />
      </div>

      {error && <p className="text-[11px] font-medium text-red-600">{error}</p>}
    </div>
  );
}
