/** iPhones and some Samsungs save HEIC, which most browsers cannot open. The file says so in its first bytes. */
export async function photoProblem(file: File): Promise<string> {
  let head: string
  try {
    head = String.fromCharCode(...new Uint8Array(await file.slice(0, 32).arrayBuffer()))
  } catch {
    return "Your phone did not hand over that photo. If it is only online, in Google Photos for example, save it to your phone first."
  }
  if (/ftyp(heic|heix|hevc|heim|heis)/.test(head) || (/ftyp(mif1|msf1)/.test(head) && !head.includes("avif")) || /\.hei[cf]$/i.test(file.name)) {
    return "That photo is in the HEIC format, which this browser cannot open. Take a screenshot of the photo and choose the screenshot."
  }
  return "We could not open that picture. Choose another one, or a screenshot of it."
}
