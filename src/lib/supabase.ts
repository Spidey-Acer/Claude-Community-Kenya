import { createClient } from "@supabase/supabase-js";
import { STORAGE_BUCKET } from "@/lib/upload-validation";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Server-side Supabase client with service role (for storage uploads)
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

export { STORAGE_BUCKET };

/**
 * Upload a file to Supabase Storage and return the public URL.
 */
export async function uploadImage(
  file: Buffer,
  fileName: string,
  contentType: string,
  folder: string = "events"
): Promise<string> {
  const path = `${folder}/${Date.now()}-${fileName}`;

  const { error } = await supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data } = supabaseAdmin.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(path);

  return data.publicUrl;
}

export { withDownload } from "@/lib/download-url";

/**
 * Delete a file from Supabase Storage by its public URL.
 */
export async function deleteImage(publicUrl: string): Promise<void> {
  const filePath = ownFilePath(publicUrl);
  if (!filePath) {
    console.warn("[storage] nothing removed: the address is not a file in our bucket");
    return;
  }

  await supabaseAdmin.storage.from(STORAGE_BUCKET).remove([filePath]);
}

/**
 * The object path, only for an address written exactly as uploadImage returns
 * it: our host, our bucket, plain segments. Compared as text, so nothing is
 * decoded or folded into another file's path.
 */
function ownFilePath(publicUrl: string): string | null {
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${STORAGE_BUCKET}/`;
  if (!publicUrl.startsWith(prefix)) return null;
  const path = publicUrl.slice(prefix.length);
  const plain = path.split("/").every((part) => /^[A-Za-z0-9._-]+$/.test(part) && part !== "." && part !== "..");
  return plain ? path : null;
}
