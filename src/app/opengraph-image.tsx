import { ImageResponse } from "next/og";
import { CARD_SANS, CARD_SERIF, loadCardFonts } from "@/lib/impact-lab/card-assets";
import { SITE_SELF_DESCRIPTION } from "@/lib/constants";

export const alt = `Claude Community Kenya. ${SITE_SELF_DESCRIPTION}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const fonts = await loadCardFonts();
  return new ImageResponse(
    <div
      style={{
        display: "flex", flexDirection: "column", justifyContent: "space-between",
        width: "100%", height: "100%", padding: "60px 76px",
        color: "#141413", background: "#FAF9F5", borderTop: "18px solid #D97757",
        fontFamily: CARD_SANS, fontWeight: 600, fontSize: 28,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span>claudekenya.org</span>
        <span>Nairobi · Mombasa · Kisumu</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", fontFamily: CARD_SERIF, fontWeight: 300, fontSize: 110, lineHeight: 1 }}>
        <span>Claude Community</span>
        <span>Kenya</span>
      </div>
      <div style={{ display: "flex", maxWidth: 880, fontSize: 32 }}>{SITE_SELF_DESCRIPTION}</div>
    </div>,
    { ...size, fonts },
  );
}
