import Foundation
import Vision

let data = FileHandle.standardInput.readDataToEndOfFile()
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.recognitionLanguages = ["zh-Hans", "en-US"]
request.usesLanguageCorrection = true
try VNImageRequestHandler(data: data, options: [:]).perform([request])
let lines: [[String: Any]] = (request.results ?? []).compactMap { observation in
    guard let text = observation.topCandidates(1).first?.string else { return nil }
    let rect = observation.boundingBox
    return ["text": text, "box": [rect.minX, 1 - rect.maxY, rect.maxX, 1 - rect.minY].map { Int($0 * 1000) }]
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: lines))
