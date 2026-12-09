import { auth } from './firebase';

const MAX_DIMENSION = 2200;
const COMPRESS_THRESHOLD_BYTES = 1.8 * 1024 * 1024; // 1.8MB

async function prepareImageForUpload(file: File): Promise<File> {
  const isStandardWebImage = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(
    file.type.toLowerCase(),
  );

  // Small standard images can be uploaded directly without re-encoding
  if (isStandardWebImage && file.size <= COMPRESS_THRESHOLD_BYTES) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const targetType = file.type === 'image/png' && file.size <= 4 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              resolve(file);
              return;
            }
            const ext = targetType === 'image/png' ? 'png' : 'jpg';
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
            resolve(new File([blob], `${baseName}.${ext}`, { type: targetType }));
          },
          targetType,
          0.9,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

async function postUploadRequest(formData: FormData, forceRefreshToken: boolean): Promise<Response> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('관리자 로그인이 필요합니다. 다시 로그인해 주세요.');
  }
  const token = await currentUser.getIdToken(forceRefreshToken);
  return fetch('/api/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
}

export async function uploadImageFiles(fileList: FileList | File[]): Promise<string[]> {
  const rawFiles = Array.from(fileList);
  if (rawFiles.length === 0) return [];

  const prepared = await Promise.all(rawFiles.map((f) => prepareImageForUpload(f)));
  const formData = new FormData();
  prepared.forEach((f) => formData.append('files', f));

  let res = await postUploadRequest(formData, false);
  if (res.status === 401) {
    res = await postUploadRequest(formData, true);
  }

  const rawText = await res.text();
  let parsed: { urls?: string[]; error?: string } = {};
  try {
    parsed = JSON.parse(rawText) as { urls?: string[]; error?: string };
  } catch {
    throw new Error(
      `업로드 응답 오류 (HTTP ${res.status}). 이미지 형식(JPG/PNG/WEBP)과 용량을 확인해 주세요.`,
    );
  }

  if (!res.ok || !parsed.urls) {
    throw new Error(parsed.error || `이미지 업로드에 실패했습니다. (HTTP ${res.status})`);
  }

  return parsed.urls;
}
