// Turns words into vector outlines, so the design kit's files need no font. Reads [[fontFile, text], ...] as JSON, writes [{d, x, y, w, h}] at 1000 units per em.
import CoreText
import Foundation
let jobs = try! JSONSerialization.jsonObject(with: FileHandle.standardInput.readDataToEndOfFile()) as! [[String]]
var fonts: [String: CTFont] = [:], out: [[String: Any]] = []
func n(_ v: CGFloat) -> String { String(format: "%.1f", v) }
for j in jobs {
  let f = fonts[j[0]] ?? { let d = (CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: j[0]) as CFURL) as! [CTFontDescriptor])[0]; let x = CTFontCreateWithFontDescriptor(d, 1000, nil); fonts[j[0]] = x; return x }()
  let line = CTLineCreateWithAttributedString(NSAttributedString(string: j[1], attributes: [NSAttributedString.Key(kCTFontAttributeName as String): f]))
  let all = CGMutablePath()
  for run in CTLineGetGlyphRuns(line) as! [CTRun] {
    let c = CTRunGetGlyphCount(run); var g = [CGGlyph](repeating: 0, count: c), p = [CGPoint](repeating: .zero, count: c)
    CTRunGetGlyphs(run, CFRange(), &g); CTRunGetPositions(run, CFRange(), &p)
    for i in 0..<c { if let q = CTFontCreatePathForGlyph(f, g[i], nil) { all.addPath(q, transform: CGAffineTransform(a: 1, b: 0, c: 0, d: -1, tx: p[i].x, ty: 0)) } }
  }
  var d = ""
  all.applyWithBlock { e in let p = e.pointee.points
    switch e.pointee.type {
    case .moveToPoint: d += "M\(n(p[0].x)) \(n(p[0].y))"
    case .addLineToPoint: d += "L\(n(p[0].x)) \(n(p[0].y))"
    case .addQuadCurveToPoint: d += "Q\(n(p[0].x)) \(n(p[0].y)) \(n(p[1].x)) \(n(p[1].y))"
    case .addCurveToPoint: d += "C\(n(p[0].x)) \(n(p[0].y)) \(n(p[1].x)) \(n(p[1].y)) \(n(p[2].x)) \(n(p[2].y))"
    default: d += "Z" } }
  let b = all.boundingBoxOfPath
  out.append(["d": d, "x": b.minX, "y": b.minY, "w": b.width, "h": b.height])
}
FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject: out))
