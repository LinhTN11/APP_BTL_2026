import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

function validateAndBuildForm(
  asset: { uri?: string; fileName?: string; type?: string; fileSize?: number } | undefined,
  defaultName: string,
  emptyMessage: string,
  invalidMessage: string,
) {
  if (!asset?.uri) {
    throw new Error(emptyMessage);
  }
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(asset.type ?? '') ||
    (asset.fileSize ?? 0) > 10 * 1024 * 1024
  ) {
    throw new Error(invalidMessage);
  }
  const form = new FormData();
  form.append('file', {
    uri: asset.uri,
    name: asset.fileName ?? defaultName,
    type: asset.type,
  } as unknown as Blob);
  return form;
}

export async function pickImage() {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    includeBase64: false,
  });
  if (result.didCancel) {
    return null;
  }
  if (result.errorCode) {
    throw new Error(result.errorMessage ?? result.errorCode);
  }
  return validateAndBuildForm(
    result.assets?.[0],
    'photo.jpg',
    'Không đọc được ảnh đã chọn.',
    'Chỉ chọn JPEG/PNG/WebP không quá 10MB.',
  );
}

export async function captureSelfie() {
  const result = await launchCamera({
    mediaType: 'photo',
    cameraType: 'front',
    saveToPhotos: false,
    includeBase64: false,
  });
  if (result.didCancel) {
    return null;
  }
  if (result.errorCode) {
    throw new Error(result.errorMessage ?? result.errorCode);
  }
  return validateAndBuildForm(
    result.assets?.[0],
    'selfie.jpg',
    'Không đọc được ảnh selfie vừa chụp.',
    'Chỉ gửi JPEG/PNG/WebP không quá 10MB.',
  );
}
