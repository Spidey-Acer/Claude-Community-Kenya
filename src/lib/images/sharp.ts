/**
 * The only place that imports sharp.
 *
 * sharp 0.35.3 has known memory faults in its AVIF/HEIC and SVG readers, and
 * members can send it files, so those two readers are switched off for the
 * whole process before anyone gets the library. Import it from here.
 */
import sharp from "sharp"

sharp.block({ operation: ["VipsForeignLoadHeif", "VipsForeignLoadSvg"] })

export default sharp
