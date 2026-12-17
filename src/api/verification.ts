import { apiRequest } from "@/api/client";

export type VerificationStatus = "UNVERIFIED" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export type VerificationDocType =
  | "STUDENT_ID"
  | "ENROLLMENT_CERTIFICATE"
  | "TUITION_RECEIPT"
  | "ACCEPTANCE_LETTER"
  | "PORTAL_SCREENSHOT"
  | "STAFF_ID"
  | "FACULTY_ID"
  | "EMPLOYMENT_LETTER"
  | "GOVERNMENT_ID"
  | "PROPERTY_OWNERSHIP_PROOF"
  | "PROPERTY_MANAGEMENT_AGREEMENT"
  | "UTILITY_BILL"
  | "BUSINESS_REGISTRATION"
  | "OTHER";

export interface VerificationSubmission {
  id: string;
  docType: VerificationDocType;
  docTypes: VerificationDocType[];
  notes: string | null;
  documentUrls: string[];
  status: "PENDING" | "APPROVED" | "REJECTED";
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
}

export interface VerificationMe {
  accountVerificationStatus: VerificationStatus;
  accountVerificationApprovedAt: string | null;
  accountVerificationDocType: VerificationDocType | null;
  submission: VerificationSubmission | null;
}

type DocOption = { value: VerificationDocType; label: string };

const STUDENT_DOC_TYPES: DocOption[] = [
  { value: "STUDENT_ID", label: "Student ID" },
  { value: "ENROLLMENT_CERTIFICATE", label: "Enrollment certificate" },
  { value: "TUITION_RECEIPT", label: "Tuition receipt" },
  { value: "ACCEPTANCE_LETTER", label: "Acceptance letter" },
  { value: "PORTAL_SCREENSHOT", label: "University portal screenshot" },
  { value: "OTHER", label: "Other proof of enrollment" },
];
const STAFF_DOC_TYPES: DocOption[] = [
  { value: "STAFF_ID", label: "Staff ID" },
  { value: "EMPLOYMENT_LETTER", label: "Employment letter" },
  { value: "PORTAL_SCREENSHOT", label: "University portal screenshot" },
  { value: "OTHER", label: "Other proof of employment" },
];
const FACULTY_DOC_TYPES: DocOption[] = [
  { value: "FACULTY_ID", label: "Faculty ID" },
  { value: "EMPLOYMENT_LETTER", label: "Employment letter" },
  { value: "PORTAL_SCREENSHOT", label: "University portal screenshot" },
  { value: "OTHER", label: "Other proof of employment" },
];
const LANDLORD_DOC_TYPES: DocOption[] = [
  { value: "GOVERNMENT_ID", label: "Government ID (passport, driver's license, or national ID)" },
  { value: "PROPERTY_OWNERSHIP_PROOF", label: "Property ownership proof (title deed or property tax bill)" },
  { value: "PROPERTY_MANAGEMENT_AGREEMENT", label: "Property management agreement" },
  { value: "UTILITY_BILL", label: "Utility bill for the property, in your name" },
  { value: "BUSINESS_REGISTRATION", label: "Business registration (if you list as an agency)" },
  { value: "OTHER", label: "Other supporting document" },
];

export function docTypesForUser(isLandlord: boolean, affiliation?: string | null): DocOption[] {
  if (isLandlord) return LANDLORD_DOC_TYPES;
  if (affiliation === "STAFF") return STAFF_DOC_TYPES;
  if (affiliation === "FACULTY") return FACULTY_DOC_TYPES;
  return STUDENT_DOC_TYPES;
}

export const DOC_LABELS: Record<VerificationDocType, string> = {
  STUDENT_ID: "Student ID",
  ENROLLMENT_CERTIFICATE: "Enrollment certificate",
  TUITION_RECEIPT: "Tuition receipt",
  ACCEPTANCE_LETTER: "Acceptance letter",
  PORTAL_SCREENSHOT: "University portal screenshot",
  STAFF_ID: "Staff ID",
  FACULTY_ID: "Faculty ID",
  EMPLOYMENT_LETTER: "Employment letter",
  GOVERNMENT_ID: "Government ID",
  PROPERTY_OWNERSHIP_PROOF: "Property ownership proof",
  PROPERTY_MANAGEMENT_AGREEMENT: "Property management agreement",
  UTILITY_BILL: "Utility bill",
  BUSINESS_REGISTRATION: "Business registration",
  OTHER: "Other proof of affiliation",
};

type Envelope<T> = { success?: boolean; data?: T } & Record<string, unknown>;
const unwrap = <T,>(res: Envelope<T> | T): T =>
  res && typeof res === "object" && "data" in (res as object) ? ((res as Envelope<T>).data as T) : (res as T);

export async function getVerificationMe(token: string): Promise<VerificationMe> {
  return unwrap(await apiRequest<Envelope<VerificationMe>>("/api/verification/me", { token }));
}

type UploadSignature = {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
  maxBytes: number;
  allowedFormats: string[];
};

async function getUploadSignature(token: string): Promise<UploadSignature> {
  return unwrap(
    await apiRequest<Envelope<UploadSignature>>("/api/verification/upload-signature", { method: "POST", body: {}, token })
  );
}

export type LocalDocument = { uri: string; name: string; mimeType: string; size?: number };

/** Uploads verification files (signed upload, private folder). */
export async function uploadVerificationFiles(files: LocalDocument[], token: string): Promise<string[]> {
  const sig = await getUploadSignature(token);
  const urls: string[] = [];
  for (const f of files) {
    const form = new FormData();
    form.append("file", { uri: f.uri, name: f.name, type: f.mimeType } as unknown as Blob);
    form.append("api_key", sig.apiKey);
    form.append("timestamp", String(sig.timestamp));
    form.append("signature", sig.signature);
    form.append("folder", sig.folder);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`, { method: "POST", body: form });
    if (!res.ok) throw new Error("Upload failed");
    const json = (await res.json()) as { secure_url: string };
    urls.push(json.secure_url);
  }
  return urls;
}

export async function submitVerification(
  input: { notes?: string | null; documents: { url: string; docType: VerificationDocType }[] },
  token: string
): Promise<{ id: string; status: string }> {
  return unwrap(
    await apiRequest<Envelope<{ id: string; status: string }>>("/api/verification/submissions", {
      method: "POST",
      body: input,
      token,
    })
  );
}
