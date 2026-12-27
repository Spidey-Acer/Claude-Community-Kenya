// The root layout adds the site name to every page title. A page that writes it
// itself shows it twice in the browser tab.

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"

it("no page or layout repeats the site name in its own title", () => {
  const app = join(process.cwd(), "src/app")
  const doubled = (readdirSync(app, { recursive: true }) as string[])
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /(^|\/)(page|layout)\.tsx$/.test(file) && file !== "layout.tsx")
    // A page's own title sits two spaces into its metadata object; share titles sit deeper.
    .filter((file) => /^ {2}title: [`"].*(Claude Community Kenya|SITE_CONFIG\.name)/m.test(readFileSync(join(app, file), "utf8")))
  expect(doubled).toEqual([])
})
