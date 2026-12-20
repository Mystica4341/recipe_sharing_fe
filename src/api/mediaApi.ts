import { axiosClient } from './axiosClient';

export type MediaFolder = 'avatars' | 'recipes' | 'steps';

export interface UploadedMedia {
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

export const mediaApi = {
  async uploadImage(file: File, folder: MediaFolder): Promise<UploadedMedia> {
    const formData = new FormData();
    formData.append('file', file);

    const { data } = await axiosClient.post<UploadedMedia>('/media/upload', formData, {
      params: { folder },
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return data;
  },

  async deleteImage(publicId: string): Promise<void> {
    await axiosClient.delete('/media', { params: { publicId } });
  },
};
