#!/usr/bin/env swift
import AppKit
import CoreGraphics
import Foundation

// Generates an Apple-style macOS Liquid Glass AppIcon.icns for AntigravityHello.app.
// Strictly self-contained (zero modifications to /Applications/Antigravity.app).

let args = CommandLine.arguments
guard args.count >= 2 else {
    fputs("Usage: generate-icon.swift <output-icns-path> [preview-png-path]\n", stderr)
    exit(1)
}

let outputIcnsPath = args[1]
let previewPngPath = args.count >= 3 ? args[2] : nil

func makeAntigravityPath(originX: CGFloat, originY: CGFloat, size: CGFloat) -> CGPath {
    // Exact 12-segment cubic Bezier silhouette from core/logo-spec.json (viewBox 0 0 100 100).
    // Mapped into CoreGraphics bottom-left coordinate space (y flipped).
    let s = size / 100.0
    func pt(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
        CGPoint(x: originX + x * s, y: originY + (100.0 - y) * s)
    }

    let p = CGMutablePath()
    p.move(to: pt(50.00, 11.27))
    p.addCurve(to: pt(33.50, 25.86), control1: pt(41.27, 11.27), control2: pt(35.91, 19.33))
    p.addCurve(to: pt(21.77, 62.95), control1: pt(28.29, 37.76), control2: pt(26.21, 50.67))
    p.addCurve(to: pt(8.14, 85.86), control1: pt(19.11, 71.74), control2: pt(13.63, 78.19))
    p.addCurve(to: pt(11.40, 88.73), control1: pt(7.99, 87.78), control2: pt(9.51, 88.79))
    p.addCurve(to: pt(29.68, 71.95), control1: pt(19.85, 86.74), control2: pt(25.67, 78.53))
    p.addCurve(to: pt(50.00, 52.86), control1: pt(34.72, 64.56), control2: pt(38.37, 52.86))
    p.addCurve(to: pt(70.32, 71.95), control1: pt(61.63, 52.86), control2: pt(65.28, 64.56))
    p.addCurve(to: pt(88.60, 88.73), control1: pt(74.33, 78.53), control2: pt(80.15, 86.74))
    p.addCurve(to: pt(91.86, 85.86), control1: pt(90.49, 88.79), control2: pt(92.01, 87.78))
    p.addCurve(to: pt(78.23, 62.95), control1: pt(86.37, 78.19), control2: pt(80.89, 71.74))
    p.addCurve(to: pt(66.50, 25.86), control1: pt(73.79, 50.67), control2: pt(71.71, 37.76))
    p.addCurve(to: pt(50.00, 11.27), control1: pt(64.09, 19.33), control2: pt(58.73, 11.27))
    p.closeSubpath()
    return p
}

func makeSquirclePath(rect: CGRect, cornerRadius: CGFloat) -> CGPath {
    // Smooth macOS continuous-style rounded rect.
    return CGPath(roundedRect: rect, cornerWidth: cornerRadius, cornerHeight: cornerRadius, transform: nil)
}

func drawRadialGlow(
    in ctx: CGContext,
    center: CGPoint,
    radius: CGFloat,
    color: CGColor,
    midAlpha: CGFloat = 0.35
) {
    let cs = CGColorSpaceCreateDeviceRGB()
    let comps = color.components ?? [1, 1, 1, 1]
    let r = comps[0], g = comps[1], b = comps[2], a = comps.count > 3 ? comps[3] : 1.0
    let c0 = CGColor(colorSpace: cs, components: [r, g, b, a])!
    let c1 = CGColor(colorSpace: cs, components: [r, g, b, a * midAlpha])!
    let c2 = CGColor(colorSpace: cs, components: [r, g, b, 0.0])!
    if let grad = CGGradient(colorsSpace: cs, colors: [c0, c1, c2] as CFArray, locations: [0.0, 0.45, 1.0]) {
        ctx.drawRadialGradient(
            grad,
            startCenter: center, startRadius: 0,
            endCenter: center, endRadius: radius,
            options: [.drawsAfterEndLocation]
        )
    }
}

func renderMasterIcon(pixelSize: Int = 1024) -> CGImage {
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: nil,
        width: pixelSize,
        height: pixelSize,
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        fatalError("Failed to create CGContext")
    }

    let W = CGFloat(pixelSize)
    let inset = W * 0.09765625 // 100px at 1024
    let tileRect = CGRect(x: inset, y: inset, width: W - inset * 2, height: W - inset * 2)
    let cornerRadius = tileRect.width * 0.225 // ~185px at 824
    let squircle = makeSquirclePath(rect: tileRect, cornerRadius: cornerRadius)

    ctx.setAllowsAntialiasing(true)
    ctx.setShouldAntialias(true)
    ctx.interpolationQuality = .high

    // 1. Outer ambient macOS tile shadow
    ctx.saveGState()
    ctx.setShadow(
        offset: CGSize(width: 0, height: -W * 0.016),
        blur: W * 0.032,
        color: CGColor(colorSpace: cs, components: [0.0, 0.0, 0.0, 0.42])!
    )
    ctx.addPath(squircle)
    ctx.setFillColor(CGColor(colorSpace: cs, components: [0.05, 0.07, 0.12, 1.0])!)
    ctx.fillPath()
    ctx.restoreGState()

    // 2. Clipped frosted Liquid Glass obsidian tile
    ctx.saveGState()
    ctx.addPath(squircle)
    ctx.clip()

    // Base rich midnight obsidian vertical gradient
    let bgColors = [
        CGColor(colorSpace: cs, components: [0.11, 0.15, 0.24, 1.0])!,
        CGColor(colorSpace: cs, components: [0.06, 0.08, 0.14, 1.0])!,
        CGColor(colorSpace: cs, components: [0.035, 0.05, 0.095, 1.0])!
    ] as CFArray
    if let bgGrad = CGGradient(colorsSpace: cs, colors: bgColors, locations: [0.0, 0.55, 1.0]) {
        ctx.drawLinearGradient(
            bgGrad,
            start: CGPoint(x: W * 0.5, y: tileRect.maxY),
            end: CGPoint(x: W * 0.5, y: tileRect.minY),
            options: []
        )
    }

    // Soft internal ambient Google 4-color light pools refracting inside the dark frosted tile
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: tileRect.minX + tileRect.width * 0.26, y: tileRect.minY + tileRect.height * 0.72),
        radius: tileRect.width * 0.52,
        color: CGColor(colorSpace: cs, components: [0.20, 0.66, 0.33, 0.26])!
    )
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: tileRect.minX + tileRect.width * 0.52, y: tileRect.minY + tileRect.height * 0.80),
        radius: tileRect.width * 0.46,
        color: CGColor(colorSpace: cs, components: [0.98, 0.74, 0.02, 0.22])!
    )
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: tileRect.minX + tileRect.width * 0.78, y: tileRect.minY + tileRect.height * 0.68),
        radius: tileRect.width * 0.50,
        color: CGColor(colorSpace: cs, components: [0.92, 0.26, 0.21, 0.24])!
    )
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: tileRect.midX, y: tileRect.minY + tileRect.height * 0.28),
        radius: tileRect.width * 0.62,
        color: CGColor(colorSpace: cs, components: [0.26, 0.52, 0.96, 0.30])!
    )

    // Subtle Liquid Glass top-surface sheen
    let sheenColors = [
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.18])!,
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.05])!,
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.0])!
    ] as CFArray
    if let sheenGrad = CGGradient(colorsSpace: cs, colors: sheenColors, locations: [0.0, 0.35, 1.0]) {
        ctx.drawLinearGradient(
            sheenGrad,
            start: CGPoint(x: tileRect.midX, y: tileRect.maxY),
            end: CGPoint(x: tileRect.midX, y: tileRect.midY - tileRect.height * 0.05),
            options: []
        )
    }

    // Subtle luminous Liquid Glass frosted orbital halo behind the mark
    ctx.saveGState()
    let haloRect = tileRect.insetBy(dx: tileRect.width * 0.13, dy: tileRect.height * 0.13)
    ctx.setLineWidth(W * 0.0045)
    ctx.setStrokeColor(CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.12])!)
    ctx.strokeEllipse(in: haloRect)
    ctx.restoreGState()

    // 3. Antigravity Liquid Glass 3D Emblem (exact logo-spec.json silhouette)
    let markSize = tileRect.width * 0.60
    let markOriginX = tileRect.midX - markSize * 0.5
    let markOriginY = tileRect.midY - markSize * 0.51
    let markPath = makeAntigravityPath(originX: markOriginX, originY: markOriginY, size: markSize)

    // Floating drop shadow beneath emblem
    ctx.saveGState()
    ctx.setShadow(
        offset: CGSize(width: 0, height: -W * 0.022),
        blur: W * 0.036,
        color: CGColor(colorSpace: cs, components: [0.0, 0.0, 0.0, 0.58])!
    )
    ctx.addPath(markPath)
    ctx.setFillColor(CGColor(colorSpace: cs, components: [0.10, 0.24, 0.58, 0.95])!)
    ctx.fillPath()
    ctx.restoreGState()

    // Clip to emblem silhouette for Google 4-color 3D Liquid Glass shading
    ctx.saveGState()
    ctx.addPath(markPath)
    ctx.clip()

    // Core rich Google Blue vertical glass base
    let blueBase = [
        CGColor(colorSpace: cs, components: [0.22, 0.49, 0.96, 1.0])!,
        CGColor(colorSpace: cs, components: [0.16, 0.43, 0.94, 1.0])!,
        CGColor(colorSpace: cs, components: [0.30, 0.58, 1.00, 1.0])!
    ] as CFArray
    if let blueGrad = CGGradient(colorsSpace: cs, colors: blueBase, locations: [0.0, 0.55, 1.0]) {
        ctx.drawLinearGradient(
            blueGrad,
            start: CGPoint(x: markOriginX + markSize * 0.5, y: markOriginY + markSize),
            end: CGPoint(x: markOriginX + markSize * 0.5, y: markOriginY),
            options: []
        )
    }

    // Spatial Google 4-color anchors matching core/logo-spec.json:
    // Green upper-left
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: markOriginX + markSize * 0.27, y: markOriginY + markSize * 0.67),
        radius: markSize * 0.46,
        color: CGColor(colorSpace: cs, components: [0.20, 0.69, 0.35, 0.96])!,
        midAlpha: 0.62
    )
    // Yellow/Amber top crown
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: markOriginX + markSize * 0.48, y: markOriginY + markSize * 0.85),
        radius: markSize * 0.42,
        color: CGColor(colorSpace: cs, components: [0.99, 0.76, 0.04, 0.96])!,
        midAlpha: 0.58
    )
    // Coral-Red upper-right
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: markOriginX + markSize * 0.72, y: markOriginY + markSize * 0.68),
        radius: markSize * 0.44,
        color: CGColor(colorSpace: cs, components: [0.94, 0.27, 0.22, 0.95])!,
        midAlpha: 0.60
    )
    // Vibrant Google Blue reinforcement across inner arch & lower legs
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: markOriginX + markSize * 0.50, y: markOriginY + markSize * 0.38),
        radius: markSize * 0.38,
        color: CGColor(colorSpace: cs, components: [0.22, 0.53, 0.98, 0.88])!,
        midAlpha: 0.52
    )

    // Translucent Liquid Glass smoky crystalline core depth (top-right inner shading)
    drawRadialGlow(
        in: ctx,
        center: CGPoint(x: markOriginX + markSize * 0.52, y: markOriginY + markSize * 0.62),
        radius: markSize * 0.30,
        color: CGColor(colorSpace: cs, components: [0.06, 0.10, 0.20, 0.24])!,
        midAlpha: 0.40
    )

    // Glossy Liquid Glass top-left specular highlight wash
    let specColors = [
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.62])!,
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.18])!,
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.0])!
    ] as CFArray
    if let specGrad = CGGradient(colorsSpace: cs, colors: specColors, locations: [0.0, 0.38, 1.0]) {
        ctx.drawLinearGradient(
            specGrad,
            start: CGPoint(x: markOriginX + markSize * 0.26, y: markOriginY + markSize * 0.96),
            end: CGPoint(x: markOriginX + markSize * 0.68, y: markOriginY + markSize * 0.36),
            options: []
        )
    }

    // Crisp inner glass rim bevel glow
    ctx.setLineWidth(W * 0.011)
    ctx.setStrokeColor(CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.52])!)
    ctx.addPath(markPath)
    ctx.strokePath()
    ctx.restoreGState()

    // Razor-sharp hairline specular edge around the emblem
    ctx.saveGState()
    ctx.setLineWidth(W * 0.0028)
    ctx.setStrokeColor(CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.65])!)
    ctx.addPath(markPath)
    ctx.strokePath()
    ctx.restoreGState()

    // 4. Apple Liquid Glass tile outer specular rim border
    ctx.saveGState()
    let borderRect = tileRect.insetBy(dx: W * 0.002, dy: W * 0.002)
    let borderPath = makeSquirclePath(rect: borderRect, cornerRadius: cornerRadius - W * 0.002)
    ctx.setLineWidth(W * 0.004)
    ctx.addPath(borderPath)
    ctx.replacePathWithStrokedPath()
    ctx.clip()

    let rimColors = [
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.55])!,
        CGColor(colorSpace: cs, components: [0.75, 0.86, 1.0, 0.18])!,
        CGColor(colorSpace: cs, components: [1.0, 1.0, 1.0, 0.30])!
    ] as CFArray
    if let rimGrad = CGGradient(colorsSpace: cs, colors: rimColors, locations: [0.0, 0.52, 1.0]) {
        ctx.drawLinearGradient(
            rimGrad,
            start: CGPoint(x: tileRect.minX, y: tileRect.maxY),
            end: CGPoint(x: tileRect.maxX, y: tileRect.minY),
            options: []
        )
    }
    ctx.restoreGState()

    ctx.restoreGState() // End tile clip

    guard let image = ctx.makeImage() else {
        fatalError("Failed to create CGImage")
    }
    return image
}

func savePNG(_ image: CGImage, to url: URL, targetPixels: Int) throws {
    let cs = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
        data: nil,
        width: targetPixels,
        height: targetPixels,
        bitsPerComponent: 8,
        bytesPerRow: 0,
        space: cs,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else {
        throw NSError(domain: "IconGen", code: 1, userInfo: [NSLocalizedDescriptionKey: "Cannot create resized CGContext"])
    }
    ctx.interpolationQuality = .high
    ctx.draw(image, in: CGRect(x: 0, y: 0, width: targetPixels, height: targetPixels))
    guard let resized = ctx.makeImage() else {
        throw NSError(domain: "IconGen", code: 2, userInfo: [NSLocalizedDescriptionKey: "Cannot make resized image"])
    }
    let rep = NSBitmapImageRep(cgImage: resized)
    guard let pngData = rep.representation(using: .png, properties: [:]) else {
        throw NSError(domain: "IconGen", code: 3, userInfo: [NSLocalizedDescriptionKey: "Cannot encode PNG"])
    }
    try pngData.write(to: url)
}

let master = renderMasterIcon(pixelSize: 1024)

let fm = FileManager.default
let tempDir = fm.temporaryDirectory.appendingPathComponent("aghello-icon-\(UUID().uuidString)", isDirectory: true)
let iconsetDir = tempDir.appendingPathComponent("AppIcon.iconset", isDirectory: true)
try fm.createDirectory(at: iconsetDir, withIntermediateDirectories: true)
defer { try? fm.removeItem(at: tempDir) }

let sizes: [(String, Int)] = [
    ("icon_16x16.png", 16),
    ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32),
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024)
]

for (filename, px) in sizes {
    try savePNG(master, to: iconsetDir.appendingPathComponent(filename), targetPixels: px)
}

if let preview = previewPngPath {
    let previewURL = URL(fileURLWithPath: preview)
    try fm.createDirectory(at: previewURL.deletingLastPathComponent(), withIntermediateDirectories: true)
    try savePNG(master, to: previewURL, targetPixels: 1024)
}

let outputURL = URL(fileURLWithPath: outputIcnsPath)
try fm.createDirectory(at: outputURL.deletingLastPathComponent(), withIntermediateDirectories: true)

let proc = Process()
proc.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
proc.arguments = ["-c", "icns", iconsetDir.path, "-o", outputURL.path]
try proc.run()
proc.waitUntilExit()

if proc.terminationStatus != 0 {
    fputs("[icon] iconutil failed with status \(proc.terminationStatus)\n", stderr)
    exit(proc.terminationStatus)
}

print("[icon] Generated \(outputURL.path)")
