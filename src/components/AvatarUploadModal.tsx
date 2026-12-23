import { useState } from 'react';
import { X } from 'lucide-react';
import { getErrorMessage, userApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { resolveImageBeforeSave, rollbackUploadedMedia } from '../utils/deferredMedia';
import { ImageUploader } from './ImageUploader';

interface AvatarUploadModalProps {
  onClose: () => void;
}

export function AvatarUploadModal({ onClose }: AvatarUploadModalProps) {
  const { currentUser, refreshProfile } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState(
    currentUser?.avatarUrl && !currentUser.avatarUrl.includes('res.cloudinary.com/demo/')
      ? currentUser.avatarUrl
      : '',
  );
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!currentUser) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    let uploadedPublicId: string | null = null;
    try {
      const resolved = await resolveImageBeforeSave(pendingAvatarFile, avatarUrl, 'avatars');
      uploadedPublicId = resolved.uploadedPublicId;
      await userApi.updateAvatar(currentUser.id, resolved.url);
      await refreshProfile();
      onClose();
    } catch (err) {
      await rollbackUploadedMedia([uploadedPublicId]);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-white px-6 py-4">
          <h2 className="font-editorial text-xl font-semibold text-[#1C1917]">
            Ảnh đại diện cá nhân
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#78716C] hover:bg-[#F2ECE1] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5 p-6">
          <ImageUploader
            label="Chọn ảnh đại diện (Cloudinary)"
            folder="avatars"
            value={avatarUrl}
            onChange={setAvatarUrl}
            pendingFile={pendingAvatarFile}
            onPendingFileChange={setPendingAvatarFile}
          />

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#E6DDD0] bg-white px-4 py-2 text-xs font-semibold text-[#57534E] hover:border-[#1C1917] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#C84B31] px-5 py-2 text-xs font-semibold text-white hover:bg-[#A63A24] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Đang lưu...' : 'Lưu ảnh đại diện'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
