// Keep old shares working without setting a file-based Twitter image on every child page.
import Image from "../opengraph-image"

export const dynamic = "force-static"

export function GET() {
  return Image()
}
