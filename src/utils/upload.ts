import { API_URL } from "@/constants/config";
import { ApiError, apiRequest } from "@/api/client";

// 1. ask the backend for a signed upload (it decides the folder),
// 2. upload the photo straight to Cloudinary,
// 3. if Cloudinary rejects it (e.g. HEIC or too large), let the backend
//    resize and upload it instead.

export type UploadType =
  | "profile_image"
  | "profile_photo"
  | "service_image"
  | "temp_service_image"
  | "temp_service_document"
  | "marketplace_image"
  | "temp_marketplace_image"
  | "lease_image"
  | "temp_lease_image"
  | "temp_lease_video"
  | "chat_image"
  | "chat_file"
  | "temp_application_document";

type Signature = {
  signature: string;
  timestamp: number;
  cloudName: string;
  apiKey: string;
  uploadParams: { folder: string; allowed_formats: string; resource_type: string };
};

export type LocalImage = { uri: string; mimeType?: string | null; fileName?: string | null };

function fileFor(image: LocalImage) {
  const type = image.mimeType || "image/jpeg";
  const ext = type.split("/")[1] || "jpg";
  const name = image.fileName || `photo-${Date.now()}.${ext}`;
  // React Native's FormData accepts { uri, name, type } for files.
  return { uri: image.uri, name, type } as unknown as Blob;
}

async function uploadViaBackend(image: LocalImage, uploadType: UploadType, token: string) {
  const form = new FormData();
  form.append("file", fileFor(image));
  form.append("uploadType", uploadType);
  const res = await fetch(`${API_URL}/api/upload/image-resize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      body?.error?.message || body?.message || "Upload failed. Please try again.",
      res.status
    );
  }
  const data = body?.data ?? body;
  return { url: data.secure_url as string, publicId: (data.public_id ?? data.publicId ?? "") as string };
}

/** Uploads a photo picked on the phone and returns its public URL. */
export async function uploadImage(
  image: LocalImage,
  uploadType: UploadType,
  token: string
): Promise<string> {
  return (await uploadImageWithId(image, uploadType, token)).url;
}

/**
 * Same as uploadImage, plus Cloudinary's public id. Temp uploads
 * (temp_* types) need the id so the backend can keep the file.
 */
export async function uploadImageWithId(
  image: LocalImage,
  uploadType: UploadType,
  token: string
): Promise<{ url: string; publicId: string }> {
  const sig = await apiRequest<{ data: Signature }>("/api/upload/signature", {
    method: "POST",
    body: { uploadType },
    token,
  });
  const s = sig.data;

  try {
    const form = new FormData();
    form.append("file", fileFor(image));
    form.append("signature", s.signature);
    form.append("timestamp", String(s.timestamp));
    form.append("api_key", s.apiKey);
    form.append("folder", s.uploadParams.folder);
    form.append("allowed_formats", s.uploadParams.allowed_formats);

    const kind = ["auto", "video"].includes(s.uploadParams.resource_type) ? s.uploadParams.resource_type : "image";
    const res = await fetch(`https://api.cloudinary.com/v1_1/${s.cloudName}/${kind}/upload`, {
      method: "POST",
      body: form,
    });
    if (!res.ok) throw new Error("Cloudinary rejected the upload");
    const data = await res.json();
    return { url: data.secure_url as string, publicId: data.public_id as string };
  } catch (e) {
    // The backend fallback only resizes images; videos have no fallback.
    if (s.uploadParams.resource_type === "video") throw e instanceof Error ? e : new Error("Video upload failed");
    return uploadViaBackend(image, uploadType, token);
  }
}
