import { mediaApi, type MediaFolder } from '../api';

export interface ResolvedImageResult {
  url: string | null;
  uploadedPublicId: string | null;
}

/**
 * Uploads a locally staged file to Cloudinary right before saving to the database.
 * If no pending file was chosen, falls back cleanly to the current/manual URL.
 */
export async function resolveImageBeforeSave(
  pendingFile: File | null,
  currentUrl: string,
  folder: MediaFolder,
): Promise<ResolvedImageResult> {
  if (pendingFile) {
    const uploaded = await mediaApi.uploadImage(pendingFile, folder);
    return {
      url: uploaded.url,
      uploadedPublicId: uploaded.publicId,
    };
  }

  return {
    url: currentUrl.trim() || null,
    uploadedPublicId: null,
  };
}

/**
 * Best-effort rollback helper: deletes newly uploaded Cloudinary assets if the subsequent DB save fails.
 */
export async function rollbackUploadedMedia(
  publicIds: Array<string | null | undefined>,
): Promise<void> {
  const validIds = publicIds.filter((id): id is string => Boolean(id && id.trim()));
  await Promise.all(
    validIds.map(async (publicId) => {
      try {
        await mediaApi.deleteImage(publicId);
      } catch {
        // Best-effort cleanup; never mask the original save error
      }
    }),
  );
}
