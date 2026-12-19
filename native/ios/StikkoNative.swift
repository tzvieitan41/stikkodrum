// StikkoDrum's own iPhone code, added to the Capacitor project by scripts/build-ios.sh: appended to
// AppDelegate.swift (so the Xcode project's file list stays as Capacitor made it), and listed in the
// generated capacitor.config.json (packageClassList), so Capacitor starts it with its own plugins and the
// web app sees it from the first moment.
//
// MusicPicker: the iPhone's own Music library picker. The chosen song is copied out of the library as an .m4a
// file in the app's temporary folder, and its path handed to the web app, which reads it and opens it like
// any other file. Songs protected by Apple Music (DRM) or only in the cloud have no file to copy: the picker
// hides them, and if one still comes through the call ends with code PROTECTED.
//   pick({prompt})  -> {path, title, artist, duration}; codes CANCELLED, DENIED, PROTECTED, EXPORT
//   close()         -> closes an open picker (the simulator self-test uses it)
//   event "picked"  -> a song was chosen and is being copied

@objc(MusicPickerPlugin)
public class MusicPickerPlugin: CAPPlugin, CAPBridgedPlugin, MPMediaPickerControllerDelegate {
    public let identifier = "MusicPickerPlugin"
    public let jsName = "MusicPicker"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "close", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?
    private weak var picker: MPMediaPickerController?

    @objc func pick(_ call: CAPPluginCall) {
        let prompt = call.getString("prompt")
        MPMediaLibrary.requestAuthorization { status in
            DispatchQueue.main.async {
                guard status == .authorized else {
                    call.reject("No access to the music library", "DENIED")
                    return
                }
                let p = MPMediaPickerController(mediaTypes: .music)
                p.allowsPickingMultipleItems = false
                p.showsCloudItems = false
                p.showsItemsWithProtectedAssets = false
                if let prompt = prompt { p.prompt = prompt }
                p.delegate = self
                self.pending?.reject("Another pick started", "CANCELLED")
                self.pending = call
                self.picker = p
                self.bridge?.viewController?.present(p, animated: true)
            }
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let p = self.picker { p.dismiss(animated: true) }
            self.pending?.reject("Closed", "CANCELLED")
            self.pending = nil
            call.resolve()
        }
    }

    public func mediaPickerDidCancel(_ mediaPicker: MPMediaPickerController) {
        mediaPicker.dismiss(animated: true)
        pending?.reject("Cancelled", "CANCELLED")
        pending = nil
    }

    public func mediaPicker(_ mediaPicker: MPMediaPickerController, didPickMediaItems collection: MPMediaItemCollection) {
        mediaPicker.dismiss(animated: true)
        guard let call = pending else { return }
        pending = nil
        guard let item = collection.items.first else { call.reject("Nothing picked", "CANCELLED"); return }
        guard let source = item.assetURL else { call.reject("Protected song", "PROTECTED"); return }
        let title = item.title ?? "Song"
        let artist = item.artist ?? ""
        notifyListeners("picked", data: ["title": title])   // the web app shows "copying" until the file is ready
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("music", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let safe = String(title.map { "/\\:?*\"<>|".contains($0) ? "-" : $0 }.prefix(60))
        let out = dir.appendingPathComponent("\(safe).m4a")
        try? FileManager.default.removeItem(at: out)
        let asset = AVURLAsset(url: source)
        guard let export = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetAppleM4A) else {
            call.reject("Cannot copy this song", "EXPORT"); return
        }
        export.outputURL = out
        export.outputFileType = .m4a
        export.exportAsynchronously {
            if export.status == .completed {
                call.resolve(["path": out.absoluteString, "title": title, "artist": artist, "duration": item.playbackDuration])
            } else {
                call.reject("Copy failed: \(export.error?.localizedDescription ?? "unknown")", "EXPORT")
            }
        }
    }
}

// HtdTest (temporary, December 2026): speed and accuracy of the bigger drum separation (HTDemucs, Meta, MIT) on
// Apple's Core ML. Downloads the model's three files once from the site (lab/models/coreml/), compiles it, runs it
// on a made-up 7.8 s chunk (the same numbers as lab/htd-speed.html, made here) and compares with the server's
// numbers. The song's STFT is not part of it (the network's inputs are the waveform and its spectrogram).
//   run({base, units: all|gpu|ane|cpu}) -> {results: [{units, load_s, first_s, runs_s, song4min_s, snr_db} | {units, error}], ...}
//   (one kind of chip a call: the page keeps each result, so a crash in one does not lose the others)
//   event "progress" {text}
@objc(HtdTestPlugin)
public class HtdTestPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HtdTestPlugin"
    public let jsName = "HtdTest"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "run", returnType: CAPPluginReturnPromise)]
    private let files = ["Manifest.json", "Data/com.apple.CoreML/model.mlmodel", "Data/com.apple.CoreML/weights/weight.bin.0",
                         "Data/com.apple.CoreML/weights/weight.bin.1"]   // weight.bin in two halves (GitHub's 100MB a file)

    @objc func run(_ call: CAPPluginCall) {
        let base = call.getString("base") ?? "https://tzvieitan41.github.io/stikkodrum/lab/models/coreml/"
        let units = call.getString("units") ?? "all"
        guard #available(iOS 17.0, *) else { call.reject("Needs iOS 17", "OLD_IOS"); return }
        Task.detached(priority: .userInitiated) {
            do { call.resolve(try await self.test(base: base, only: units)) }
            catch { call.reject(String(describing: error), "FAILED") }
        }
    }
    private func say(_ s: String) { notifyListeners("progress", data: ["text": s]) }
    private func fetch(_ url: URL, to: URL) async throws {
        let (tmp, resp) = try await URLSession.shared.download(from: url)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else {
            throw NSError(domain: "HtdTest", code: 1, userInfo: [NSLocalizedDescriptionKey: "download failed: \(url.lastPathComponent)"])
        }
        let fm = FileManager.default
        try? fm.removeItem(at: to)
        try fm.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
        try fm.moveItem(at: tmp, to: to)
    }
    @available(iOS 17.0, *)
    private func test(base: String, only: String) async throws -> [String: Any] {
        let fm = FileManager.default, b = URL(string: base)!
        let dir = fm.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("htd")
        let pkg = dir.appendingPathComponent("htd.mlpackage"), compiled = dir.appendingPathComponent("htd.mlmodelc")
        var R: [String: Any] = ["os": UIDevice.current.systemVersion]
        var sys = utsname(); uname(&sys)
        R["device"] = withUnsafePointer(to: &sys.machine) { $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) } }
        say("downloading")
        let (md, _) = try await URLSession.shared.data(from: b.appendingPathComponent("coreml-meta.json"))
        guard let meta = try JSONSerialization.jsonObject(with: md) as? [String: Any],
              let L = meta["L"] as? Int, let F = meta["F"] as? Int, let T = meta["T"] as? Int,
              let rt = meta["ref_time"] as? [Double], let rf = meta["ref_freq"] as? [Double],
              let ts = meta["time_stride"] as? Int, let fs = meta["freq_stride"] as? Int else {
            throw NSError(domain: "HtdTest", code: 2, userInfo: [NSLocalizedDescriptionKey: "bad coreml-meta.json"])
        }
        let stamp = dir.appendingPathComponent("stamp"), want = String(md.count)
        if !fm.fileExists(atPath: compiled.path) || (try? String(contentsOf: stamp, encoding: .utf8)) != want {
            var t = Date()
            for (i, f) in files.enumerated() {
                say("downloading \(i + 1)/\(files.count)")
                try await fetch(b.appendingPathComponent("htd.mlpackage/" + f), to: pkg.appendingPathComponent(f))
            }
            let wdir = pkg.appendingPathComponent("Data/com.apple.CoreML/weights"), whole = wdir.appendingPathComponent("weight.bin")
            var data = try Data(contentsOf: wdir.appendingPathComponent("weight.bin.0"))
            data.append(try Data(contentsOf: wdir.appendingPathComponent("weight.bin.1")))
            try data.write(to: whole); data = Data()
            try? fm.removeItem(at: wdir.appendingPathComponent("weight.bin.0")); try? fm.removeItem(at: wdir.appendingPathComponent("weight.bin.1"))
            R["download_s"] = -t.timeIntervalSinceNow
            say("compiling"); t = Date()
            let c = try await MLModel.compileModel(at: pkg)
            try? fm.removeItem(at: compiled); try fm.moveItem(at: c, to: compiled); try? fm.removeItem(at: pkg)
            try want.write(to: stamp, atomically: true, encoding: .utf8)
            R["compile_s"] = -t.timeIntervalSinceNow
        }
        // the made-up chunk (Math.imul LCG of the lab page)
        let mix = try MLMultiArray(shape: [1, 2, NSNumber(value: L)], dataType: .float32)
        let mag = try MLMultiArray(shape: [1, 4, NSNumber(value: F), NSNumber(value: T)], dataType: .float32)
        var x: UInt32 = 12345
        func rnd() -> Double { x = x &* 1103515245 &+ 12345; return Double(x) / 4294967296 - 0.5 }
        let pm = mix.dataPointer.bindMemory(to: Float.self, capacity: 2 * L)
        for i in 0..<(2 * L) { pm[i] = Float(0.2 * rnd()) }
        let pg = mag.dataPointer.bindMemory(to: Float.self, capacity: 4 * F * T)
        for i in 0..<(4 * F * T) { pg[i] = Float(rnd()) }
        let input = try MLDictionaryFeatureProvider(dictionary: ["mix": mix, "mag": mag])
        func value(_ a: MLMultiArray, _ flat: Int) -> Double {   // by position in a packed array of the same shape
            var rest = flat, idx = [NSNumber](repeating: 0, count: a.shape.count)
            for d in stride(from: a.shape.count - 1, through: 0, by: -1) { let n = a.shape[d].intValue; idx[d] = NSNumber(value: rest % n); rest /= n }
            return a[idx].doubleValue
        }
        var results: [[String: Any]] = []
        for (name, cu) in [("all", MLComputeUnits.all), ("gpu", .cpuAndGPU), ("ane", .cpuAndNeuralEngine), ("cpu", .cpuOnly)] where name == only {
            var r: [String: Any] = ["units": name]
            do {
                say("loading (\(name))")
                let cfg = MLModelConfiguration(); cfg.computeUnits = cu
                var t = Date(); let model = try await MLModel.load(contentsOf: compiled, configuration: cfg); r["load_s"] = -t.timeIntervalSinceNow
                say("separating (\(name))")
                t = Date(); var out = try await model.prediction(from: input); r["first_s"] = -t.timeIntervalSinceNow
                var runs: [Double] = []
                for _ in 0..<3 { t = Date(); out = try await model.prediction(from: input); runs.append(-t.timeIntervalSinceNow) }
                r["runs_s"] = runs
                let med = runs.sorted()[1]; r["song4min_s"] = med * 41
                guard let ot = out.featureValue(for: "time")?.multiArrayValue, let of = out.featureValue(for: "freq")?.multiArrayValue else {
                    throw NSError(domain: "HtdTest", code: 3, userInfo: [NSLocalizedDescriptionKey: "no outputs"])
                }
                var se = 0.0, sr = 0.0
                for (i, v) in rt.enumerated() { let e = value(ot, i * ts) - v; se += e * e; sr += v * v }
                for (i, v) in rf.enumerated() { let e = value(of, i * fs) - v; se += e * e; sr += v * v }
                r["snr_db"] = se.isFinite ? 10 * log10(sr / (se + 1e-20)) : -1
            } catch { r["error"] = String(describing: error) }
            results.append(r)
        }
        R["results"] = results
        return R
    }
}
