import { supabase } from "@/integrations/supabase/client";

const TEN_YEARS = 60 * 60 * 24 * 365 * 10;

/** Saves a photo in the signed-in person's own folder and returns a link to show it. */
export async function uploadImage(userId: string, file: File, folder: "products" | "avatars"): Promise<string> {
  const ext = (file.name.split(".").pop() ?? "jpg").replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
  const path = `${userId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from("farm-media").upload(path, file, { contentType: file.type });
  if (up.error) throw new Error(up.error.message);
  const signed = await supabase.storage.from("farm-media").createSignedUrl(path, TEN_YEARS);
  if (signed.error) throw new Error(signed.error.message);
  return signed.data.signedUrl;
}
