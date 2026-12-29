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

// HtdSep: the drum track by SCNet (starrytong, MIT) on Core ML (native/ios/ScnetCore.swift), the bigger separation of
// the iPhone app. The model is compiled into the app (public/models/scnet/scnet.mlmodelc, scripts/build-ios.sh). Until
// 1.6.0 it was HTDemucs, and the name stayed; the Android app has the same network and the same calls (StikkoSepPlugin).
// The song comes in 16-bit pieces as base64. The drums go back as files (16-bit, left then right), one per piece of
// the song as it is done, read by the page with fetch: no big text through the bridge (Xcode's log printed all of
// it, which made the app crawl when run from Xcode, 0.24.x).
//   available()            -> {ok, why, tag}   (iOS 17, the model in the app, 4 GB of memory or more)
//   begin({n})              a song of n samples at 44.1 kHz (stereo)
//   put({at, l, r})         samples from at, each channel base64 of 16-bit little-endian
//   run()                  -> {secs, load, model, dsp} when the whole song is done; event "ready" {n} after each piece
//   parts({from})          -> {parts: [{from, to, url}]}: the drums files from sample `from` on
//   end()                   stops and frees the song and its files (the model stays loaded)
// While the app is not in front (another app, the screen locked) the separation waits: the GPU is not ours then.
// StikkoReview: Apple's own window for rating the app. When to ask is decided in app.js (rateTick); whether it is shown
// is decided by iOS (at most three times a year for each person, never in TestFlight), and it doesn't tell.
@objc(StikkoReviewPlugin)
public class StikkoReviewPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StikkoReviewPlugin"
    public let jsName = "StikkoReview"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise)]

    @objc func request(_ call: CAPPluginCall) {
        Task { @MainActor in
            if #available(iOS 16.0, *), let scene = self.bridge?.viewController?.view.window?.windowScene {
                AppStore.requestReview(in: scene)
            }
            call.resolve()
        }
    }
}

@objc(HtdSepPlugin)
public class HtdSepPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HtdSepPlugin"
    public let jsName = "HtdSep"
    public let pluginMethods: [CAPPluginMethod] = ["available", "begin", "put", "run", "parts", "end"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    private var sep: ScnetSeparator?
    private var inL: UnsafeMutablePointer<Int16>?, inR: UnsafeMutablePointer<Int16>?
    private var outL: UnsafeMutablePointer<Int16>?, outR: UnsafeMutablePointer<Int16>?
    private var n = 0, gen = 0, active = true
    private var done: [(from: Int, to: Int, url: String)] = []
    private let lock = NSLock(), work = DispatchQueue(label: "htd", qos: .userInitiated)
    private var url: URL? { Bundle.main.resourceURL?.appendingPathComponent("public/models/scnet/scnet.mlmodelc") }
    private var dir: URL { FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("htd-parts") }

    override public func load() {
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: nil) { [weak self] _ in self?.setActive(true) }
        nc.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: nil) { [weak self] _ in self?.setActive(false) }
        try? FileManager.default.removeItem(at: dir)   // what a closed app left
    }
    private func setActive(_ a: Bool) { lock.lock(); active = a; lock.unlock() }
    private func isActive() -> Bool { lock.lock(); defer { lock.unlock() }; return active }
    private func live(_ my: Int) -> Bool { lock.lock(); defer { lock.unlock() }; return gen == my }

    @objc func available(_ call: CAPPluginCall) {
        var why = ""
        #if targetEnvironment(simulator) && arch(x86_64)
        // GitHub's Intel Macs: the simulator check goes the Open-Unmix way there, as phones with little memory do; the
        // Swift code is checked by itself (scnet-swift.yml)
        why = "Intel simulator"
        #endif
        if !why.isEmpty {}
        else if #unavailable(iOS 17.0) { why = "iOS" }
        else if url == nil || !FileManager.default.fileExists(atPath: url!.path) { why = "no model" }
        else if ProcessInfo.processInfo.physicalMemory < 3_500_000_000 { why = "memory" }
        call.resolve(["ok": why.isEmpty, "why": why, "tag": "scnc1-"])   // (tag: stored drum tracks and hits, apart for each network)
    }
    private func free() {   // with the lock held
        for p in [inL, inR, outL, outR] { p?.deallocate() }
        inL = nil; inR = nil; outL = nil; outR = nil; n = 0; done = []
        try? FileManager.default.removeItem(at: dir)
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
                try? FileManager.default.createDirectory(at: self.dir, withIntermediateDirectories: true)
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
        lock.lock(); let my = gen, k = n, a = inL, b = inR, c = outL, d = outR, folder = dir; lock.unlock()
        guard k > 0, let a = a, let b = b, let c = c, let d = d else { call.reject("no song", "NO_SONG"); return }
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = true }   // no auto-lock mid-song, nor after it (AppDelegate sets it at the start too)
        work.async {
            do {
                let t0 = Date()
                #if targetEnvironment(simulator)
                let units = MLComputeUnits.cpuOnly   // GitHub's Macs have no GPU for the simulator
                #else
                let units = MLComputeUnits.cpuAndGPU  // the fastest on the iPhone 16e; the Neural Engine closed the app
                #endif
                if self.sep == nil, let u = self.url {
                    // the GPU's numbers are compared with the processor's once for each version of iOS
                    let mark = "scnet1 " + ProcessInfo.processInfo.operatingSystemVersionString, kept = UserDefaults.standard
                    self.sep = try ScnetSeparator(compiled: u, units: units, trusted: kept.string(forKey: "scnetGPU") == mark) { kept.set(mark, forKey: "scnetGPU") }
                }
                guard let sep = self.sep else { throw NSError(domain: "Htd", code: 3, userInfo: [NSLocalizedDescriptionKey: "no model"]) }
                let load = -t0.timeIntervalSinceNow, m0 = sep.modelSecs, d0 = sep.dspSecs
                print("HtdSep: model ready in", load, "s; separating", k, "samples")
                var prev = 0, tries = 0
                // wait while the app is not in front (true: go on; false: this song was stopped)
                let waitActive: () -> Bool = {
                    while self.live(my) && !self.isActive() { Thread.sleep(forTimeInterval: 0.3) }
                    return self.live(my)
                }
                try sep.song(a, b, k, c, d, retry: { err in
                    tries += 1
                    print("HtdSep: piece failed (try \(tries)):", err)
                    if !self.isActive() { return waitActive() }    // sent to the background mid-piece: again once back
                    if tries == 2 { do { try sep.useProcessor(); print("HtdSep: on the processor from here on") } catch { return false } }
                    return tries <= 3 && self.live(my)
                }) { r in
                    tries = 0
                    guard self.live(my) else { return false }
                    // the drums from prev to r, as a file: left then right, 16-bit
                    let f = folder.appendingPathComponent("\(my)-\(prev).pcm")
                    var data = Data(bytes: c + prev, count: 2 * (r - prev)); data.append(Data(bytes: d + prev, count: 2 * (r - prev)))
                    do { try data.write(to: f) } catch { print("HtdSep: write", error); return false }
                    self.lock.lock(); let ok = self.gen == my; if ok { self.done.append((prev, r, f.absoluteString)) }; self.lock.unlock()
                    if !ok { return false }
                    prev = r
                    self.notifyListeners("ready", data: ["n": r])
                    return r >= k || waitActive()
                }
                let model = sep.modelSecs - m0, dsp = sep.dspSecs - d0, secs = -t0.timeIntervalSinceNow
                print("HtdSep: done in", secs, "s (network", model, "s, our part", dsp, "s)")
                self.live(my) ? call.resolve(["secs": secs, "load": load, "model": model, "dsp": dsp]) : call.reject("stopped", "STOPPED")
            } catch { call.reject(String(describing: error), "FAILED") }
        }
    }
    @objc func parts(_ call: CAPPluginCall) {
        let from = call.getInt("from") ?? 0
        lock.lock(); let list = done.filter { $0.to > from }.map { ["from": $0.from, "to": $0.to, "url": $0.url] as [String: Any] }; lock.unlock()
        call.resolve(["parts": list])
    }
    @objc func end(_ call: CAPPluginCall) {
        lock.lock(); gen += 1; let g = gen; lock.unlock()
        work.async { self.lock.lock(); if self.gen == g { self.free() }; self.lock.unlock() }   // after a running song stops
        call.resolve()
    }
}
