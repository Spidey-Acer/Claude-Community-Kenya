import { PutObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { r2Bucket, r2Client } from "@/lib/gallery/r2"

/**
 * The one place an upload address is minted.
 *
 * The signer leaves the file type out of the signature unless it is told to
 * sign it, and the bucket is served from a public domain: without this, whoever
 * holds the address chooses what the stored file is served as. The type and the
 * length are both signed, so storage refuses a request that sends anything else.
 */
export function signedPutUrl(upload: {
  key: string
  contentType: string
  contentLength: number
  expiresIn: number
}): Promise<string> {
  return getSignedUrl(
    r2Client(),
    new PutObjectCommand({
      Bucket: r2Bucket(),
      Key: upload.key,
      ContentType: upload.contentType,
      ContentLength: upload.contentLength,
    }),
    { expiresIn: upload.expiresIn, signableHeaders: new Set(["content-type"]) },
  )
}
