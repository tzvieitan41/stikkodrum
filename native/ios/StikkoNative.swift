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

// HtdSep: the drum track by HTDemucs (Meta, MIT) on Core ML (native/ios/HtdCore.swift), the bigger separation that
// only the iPhone app has. The model is compiled into the app (public/models/htd/htd.mlmodelc, scripts/build-ios.sh).
// The song goes over in 16-bit pieces as base64, and the drums come back the same way while the rest is still
// being separated (event "ready" {n}: samples 0..<n are final).
//   available()           -> {ok, why}   (iOS 17, the model in the app, 6 GB of memory or more)
//   begin({n})             a song of n samples at 44.1 kHz (stereo)
//   put({at, l, r})        samples from at, each channel base64 of 16-bit little-endian
//   run()                 -> {secs} when the whole song is done; events "ready" {n}
//   get({at, k})          -> {l, r} of k samples from at (only below the last "ready")
//   end()                  stops and frees the song (the model stays loaded)
@objc(HtdSepPlugin)
public class HtdSepPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HtdSepPlugin"
    public let jsName = "HtdSep"
    public let pluginMethods: [CAPPluginMethod] = ["available", "begin", "put", "run", "get", "end"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    private var sep: HtdSeparator?
    private var inL: UnsafeMutablePointer<Int16>?, inR: UnsafeMutablePointer<Int16>?
    private var outL: UnsafeMutablePointer<Int16>?, outR: UnsafeMutablePointer<Int16>?
    private var n = 0, ready = 0, gen = 0
    private let lock = NSLock(), work = DispatchQueue(label: "htd", qos: .userInitiated)
    private var url: URL? { Bundle.main.resourceURL?.appendingPathComponent("public/models/htd/htd.mlmodelc") }

    @objc func available(_ call: CAPPluginCall) {
        var why = ""
        #if targetEnvironment(simulator) && arch(x86_64)
        // GitHub's Intel Macs: about 90 s a piece on their CPU, and its drum tracks gave no hits; the simulator check
        // goes the Open-Unmix way, and the Swift code is checked on an Apple-silicon Mac (htd-swift.yml)
        why = "Intel simulator"
        #endif
        if !why.isEmpty {}
        else if #unavailable(iOS 17.0) { why = "iOS" }
        else if url == nil || !FileManager.default.fileExists(atPath: url!.path) { why = "no model" }
        else if ProcessInfo.processInfo.physicalMemory < 5_500_000_000 { why = "memory" }
        call.resolve(["ok": why.isEmpty, "why": why])
    }
    private func free() {
        for p in [inL, inR, outL, outR] { p?.deallocate() }
        inL = nil; inR = nil; outL = nil; outR = nil; n = 0; ready = 0
    }
    @objc func begin(_ call: CAPPluginCall) {
        let k = call.getInt("n") ?? 0
        lock.lock(); gen += 1; lock.unlock()   // a song still separating stops after its piece; then its memory goes
        work.async {
            self.lock.lock(); self.free()
            if k > 0 {
                self.n = k
                self.inL = .allocate(capacity: k); self.inR = .allocate(capacity: k); self.outL = .allocate(capacity: k); self.outR = .allocate(capacity: k)
                for p in [self.inL!, self.inR!, self.outL!, self.outR!] { p.initialize(repeating: 0, count: k) }
            }
            self.lock.unlock(); call.resolve()
        }
    }
    private func unpack(_ b64: String?, _ to: UnsafeMutablePointer<Int16>?, _ at: Int) -> Bool {
        guard let b = b64, let d = Data(base64Encoded: b), let to = to else { return false }
        let k = min(d.count / 2, n - at); if k <= 0 { return k == 0 }
        d.withUnsafeBytes { (p: UnsafeRawBufferPointer) in
            let s = p.bindMemory(to: Int16.self); for i in 0..<k { to[at + i] = Int16(littleEndian: s[i]) }
        }
        return true
    }
    @objc func put(_ call: CAPPluginCall) {
        let at = call.getInt("at") ?? 0
        lock.lock(); let ok = at >= 0 && unpack(call.getString("l"), inL, at) && unpack(call.getString("r"), inR, at); lock.unlock()
        ok ? call.resolve() : call.reject("bad piece", "BAD")
    }
    @objc func run(_ call: CAPPluginCall) {
        lock.lock(); let my = gen, k = n, a = inL, b = inR, c = outL, d = outR; lock.unlock()
        guard k > 0, let a = a, let b = b, let c = c, let d = d else { call.reject("no song", "NO_SONG"); return }
        work.async {
            do {
                let t0 = Date()
                #if targetEnvironment(simulator)
                let units = MLComputeUnits.cpuOnly   // GitHub's Macs have no GPU for the simulator
                #else
                let units = MLComputeUnits.cpuAndGPU  // the fastest on the iPhone 16e; the Neural Engine closed the app
                #endif
                if self.sep == nil, let u = self.url { print("HtdSep: loading"); self.sep = try HtdSeparator(compiled: u, units: units) }
                guard let sep = self.sep else { throw NSError(domain: "Htd", code: 3, userInfo: [NSLocalizedDescriptionKey: "no model"]) }
                let load = -t0.timeIntervalSinceNow
                print("HtdSep: loaded in", load, "s; separating", k, "samples")
                try sep.song(a, b, k, c, d) { r in
                    print("HtdSep: ready", r)
                    self.lock.lock(); let live = self.gen == my; if live { self.ready = r }; self.lock.unlock()
                    if live { self.notifyListeners("ready", data: ["n": r]) }
                    return live
                }
                self.lock.lock(); let live = self.gen == my; self.lock.unlock()
                live ? call.resolve(["secs": -t0.timeIntervalSinceNow, "load": load]) : call.reject("stopped", "STOPPED")
            } catch { call.reject(String(describing: error), "FAILED") }
        }
    }
    @objc func get(_ call: CAPPluginCall) {
        let at = call.getInt("at") ?? 0
        lock.lock()
        let k = min(call.getInt("k") ?? 0, ready - at)
        guard at >= 0, k > 0, let l = outL, let r = outR else { lock.unlock(); call.reject("not ready", "NOT_READY"); return }
        let dl = Data(bytes: l + at, count: 2 * k), dr = Data(bytes: r + at, count: 2 * k)
        lock.unlock()
        call.resolve(["l": dl.base64EncodedString(), "r": dr.base64EncodedString(), "k": k])
    }
    @objc func end(_ call: CAPPluginCall) {
        lock.lock(); gen += 1; let g = gen; lock.unlock()
        work.async { self.lock.lock(); if self.gen == g { self.free() }; self.lock.unlock() }   // after a running song stops
        call.resolve()
    }
}
