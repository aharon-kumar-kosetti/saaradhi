import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Linking } from 'react-native';

import type { PickedFile } from '@/lib/api';
import { isLikelyMemoryError, validatePickedFile } from '@/lib/file-guard';

export type PickerFailureReason =
  | 'permission_denied'
  | 'permission_blocked'
  | 'camera_unavailable'
  | 'empty'
  | 'too_large'
  | 'unsupported_type'
  | 'unreadable'
  | 'picker_error';

export type PickResult =
  | { ok: true; file: PickedFile }
  | { ok: false; reason: PickerFailureReason }
  | { canceled: true };

/** Reads the file byte size without loading its contents into memory, when the platform exposes it. */
export function probeFileSize(uri: string): number | undefined {
  try {
    const size = new File(uri).size;
    return typeof size === 'number' && Number.isFinite(size) && size >= 0 ? size : undefined;
  } catch {
    return undefined;
  }
}

export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Ignore when the OS refuses or has no settings handler.
  }
}

/** Safely launches camera or photo library, validating permissions, URI, type, and size. */
export async function pickImageFile(fromCamera: boolean): Promise<PickResult> {
  if (fromCamera) {
    let permission: ImagePicker.PermissionResponse;
    try {
      permission = await ImagePicker.requestCameraPermissionsAsync();
    } catch {
      return { ok: false, reason: 'camera_unavailable' };
    }
    if (!permission?.granted) {
      return {
        ok: false,
        reason: permission?.canAskAgain === false ? 'permission_blocked' : 'permission_denied',
      };
    }
  }

  let result: ImagePicker.ImagePickerResult;
  try {
    // base64 comes from the picker itself, so the app does not need to re-read the image file.
    const options: ImagePicker.ImagePickerOptions = {
      quality: 0.7,
      mediaTypes: ['images'],
      base64: true,
    };
    result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  } catch (error) {
    if (isLikelyMemoryError(error)) return { ok: false, reason: 'too_large' };
    return { ok: false, reason: fromCamera ? 'camera_unavailable' : 'picker_error' };
  }

  if (!result || result.canceled) return { canceled: true };
  const asset = Array.isArray(result.assets) ? result.assets[0] : undefined;
  if (!asset) return { ok: false, reason: 'unreadable' };

  const base64 = typeof asset.base64 === 'string' ? asset.base64 : undefined;
  const size =
    typeof asset.fileSize === 'number'
      ? asset.fileSize
      : typeof asset.uri === 'string' && asset.uri.trim().length > 0
        ? probeFileSize(asset.uri)
        : undefined;

  // The picker encodes the processed image as JPEG when base64 is asked for.
  const mimeType = base64 && base64.length > 0 ? 'image/jpeg' : asset.mimeType;

  // When the picker already compressed the image into base64, validate the encoded payload size
  // so high-megapixel photos shrunk below 8 MB by quality: 0.7 are still accepted.
  return validatePickedFile({
    uri: asset.uri,
    name: asset.fileName ?? 'photo.jpg',
    mimeType,
    size: base64 && base64.length > 0 ? undefined : size,
    base64,
  });
}

/** Safely picks a PDF document and checks size and type before any base64 read occurs. */
export async function pickPdfFile(): Promise<PickResult> {
  let result: DocumentPicker.DocumentPickerResult;
  try {
    result = await DocumentPicker.getDocumentAsync({
      type: 'application/pdf',
      copyToCacheDirectory: true,
    });
  } catch (error) {
    if (isLikelyMemoryError(error)) return { ok: false, reason: 'too_large' };
    return { ok: false, reason: 'picker_error' };
  }

  if (!result || result.canceled) return { canceled: true };
  const asset = Array.isArray(result.assets) ? result.assets[0] : undefined;
  if (!asset) return { ok: false, reason: 'unreadable' };

  const size =
    typeof asset.size === 'number'
      ? asset.size
      : typeof asset.uri === 'string' && asset.uri.trim().length > 0
        ? probeFileSize(asset.uri)
        : undefined;

  return validatePickedFile({
    uri: asset.uri,
    name: asset.name,
    mimeType: asset.mimeType ?? 'application/pdf',
    size,
    requirePdf: true,
  });
}
