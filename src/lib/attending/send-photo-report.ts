/**
 * Sends one photo report. Only the card page's failure paths call it, with
 * facts they already hold; it is never given the photo or the name.
 */
import { csrfHeaders } from "@/lib/csrf-client"
import type { PhotoReport } from "./photo-report"

type Attempt = Pick<PhotoReport, "way" | "outcome"> &
  Partial<Pick<PhotoReport, "files" | "fileType" | "fileKb" | "secondsOpen" | "pageWasHidden" | "errorName">>

interface Hints {
  model?: string
  platform?: string
  platformVersion?: string
  fullVersionList?: { brand: string; version: string }[]
}
interface HintedNavigator extends Navigator {
  deviceMemory?: number
  userAgentData?: { getHighEntropyValues(names: string[]): Promise<Hints> }
}

const IN_APP = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|musical_ly|BytedanceWebview|Line\//
const BROWSER = /(?:MiuiBrowser|SamsungBrowser|OPR|OPT|EdgA|Firefox|FxiOS|CriOS|Chrome|Version)\/[\d.]+/

/** Keeps to what the route accepts, so an odd browser name never costs us the report. */
const clean = (value: string | undefined, max: number) => (value ?? "").replace(/[^\w .:/+;()-]/g, " ").slice(0, max)

export async function describeBrowser(nav: Navigator): Promise<Pick<PhotoReport, "browser" | "system" | "model" | "insideAnotherApp" | "memoryGb">> {
  const hinted = nav as HintedNavigator
  const hints = await hinted.userAgentData?.getHighEntropyValues(["model", "platformVersion", "fullVersionList"]).catch(() => undefined)
  const brands = hints?.fullVersionList?.filter((b) => !/not.?a.?brand/i.test(b.brand)).map((b) => `${b.brand} ${b.version}`)
  return {
    browser: clean(brands?.join("; ") || BROWSER.exec(nav.userAgent)?.[0], 80),
    system: clean(hints?.platform ? `${hints.platform} ${hints.platformVersion ?? ""}` : /Android [\d.]+|OS [\d_]+/.exec(nav.userAgent)?.[0], 40),
    model: clean(hints?.model, 40),
    insideAnotherApp: IN_APP.test(nav.userAgent),
    memoryGb: hinted.deviceMemory ?? 0,
  }
}

/** Never throws: a report that cannot be sent must not get in the guest's way. */
export async function sendPhotoReport(attempt: Attempt): Promise<void> {
  try {
    const report: PhotoReport = {
      files: 0,
      fileType: "",
      fileKb: 0,
      secondsOpen: 0,
      pageWasHidden: false,
      errorName: "",
      ...attempt,
      ...(await describeBrowser(navigator)),
    }
    report.fileType = clean(report.fileType, 60)
    report.errorName = clean(report.errorName, 40)
    await fetch("/api/card/photo-report", { method: "POST", headers: await csrfHeaders(), body: JSON.stringify(report), keepalive: true })
  } catch {}
}
