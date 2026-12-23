// Cut the background out of every photo in a folder with macOS's own subject lifting (free, nothing leaves the Mac).
// Writes a cropped, transparent PNG per photo. Needs macOS 14+.
// Run: swift scripts/cutout.swift <photos folder> <output folder>
import CoreImage
import Foundation
import Vision

guard CommandLine.arguments.count == 3 else { print("usage: swift scripts/cutout.swift <photos folder> <output folder>"); exit(1) }
let input = URL(fileURLWithPath: CommandLine.arguments[1]), output = URL(fileURLWithPath: CommandLine.arguments[2])
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
let context = CIContext()

for file in try FileManager.default.contentsOfDirectory(at: input, includingPropertiesForKeys: nil).sorted(by: { $0.path < $1.path })
where ["heic", "jpg", "jpeg", "png"].contains(file.pathExtension.lowercased()) {
    do {
        // turn it the way the camera was held first
        guard let photo = CIImage(contentsOf: file, options: [.applyOrientationProperty: true]) else { print("SKIPPED \(file.lastPathComponent): can't open"); continue }
        let handler = VNImageRequestHandler(ciImage: photo)
        let request = VNGenerateForegroundInstanceMaskRequest()
        try handler.perform([request])
        guard let found = request.results?.first else { print("SKIPPED \(file.lastPathComponent): no subject found"); continue }
        let cut = CIImage(cvPixelBuffer: try found.generateMaskedImage(ofInstances: found.allInstances, from: handler, croppedToInstancesExtent: true))
        let name = file.deletingPathExtension().lastPathComponent + ".png"
        try context.writePNGRepresentation(of: cut, to: output.appendingPathComponent(name), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
        print("\(name) \(Int(cut.extent.width))x\(Int(cut.extent.height))\(found.allInstances.count > 1 ? " (\(found.allInstances.count) objects kept, check it)" : "")")
    } catch { print("SKIPPED \(file.lastPathComponent): \(error.localizedDescription)") }
}
