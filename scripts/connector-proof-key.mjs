/**
 * Makes one connector-proof key and shows it on this screen only.
 * Run it yourself: node scripts/connector-proof-key.mjs
 * It writes nothing to disk, so a lost key means making a new one.
 */
import { createHash, randomBytes } from "node:crypto"

const key = `cckc_${randomBytes(32).toString("base64url")}`
const hash = createHash("sha256").update(key).digest("hex")

process.stdout.write(`
1. Paste into Claude when adding the connector (request header "Authorization"):

Bearer ${key}

2. Set in Vercel as CONNECTOR_PROOF_HASH:

${hash}

Also set CONNECTOR_PROOF_NAME to a short name, such as "Peter".
The key goes into Claude only. The hash goes into Vercel only. Close this window when done.
`)
