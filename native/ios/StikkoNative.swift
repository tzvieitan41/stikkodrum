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

// Listen: records the song playing near the phone ("Listen to a song playing") without stopping the music another
// app plays. In the browser the microphone (getUserMedia) pauses Spotify, YouTube and the Music app (WebKit bug
// 264473); here the audio session mixes with them (.mixWithOthers) and sends their sound to the speaker, not the
// earpiece. Recording goes on while the user is in another app (UIBackgroundModes audio, set by build-ios.sh), so
// one can start listening, go to Spotify or YouTube, play the song and come back. While listening: 16-bit mono WAV
// in the temporary folder, and the level of every 4096 samples for the web app, which decides when the song is
// over and which part has music. On stop that part becomes an .m4a (small enough to hand over and keep).
//   start()                 -> {sampleRate}; codes DENIED, NO_INPUT, BUSY, FAILED
//   status()                -> {samples, sampleRate, db: [levels since the last call], peak, stopped}
//                              (stopped: a phone call or the like took the microphone, or 10 minutes are up)
//   stop({keep, from, to})  -> {path} of the .m4a (seconds from..to) when keep, else {} and the WAV is deleted
@objc(ListenPlugin)
public class ListenPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ListenPlugin"
    public let jsName = "Listen"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]
    private var engine: AVAudioEngine?
    private var file: AVAudioFile?
    private var url: URL?
    private let lock = NSLock()
    private var levels: [Double] = []
    private var samples: Int = 0
    private var peak: Double = 0
    private var acc: Double = 0
    private var accN = 0
    private var interrupted = false
    private var rate: Double = 48000
    private let maxSeconds: Double = 600

    @objc func start(_ call: CAPPluginCall) {
        if engine != nil { call.reject("Already listening", "BUSY"); return }
        AVAudioSession.sharedInstance().requestRecordPermission { ok in
            DispatchQueue.main.async {
                if ok { self.begin(call) } else { call.reject("No microphone access", "DENIED") }
            }
        }
    }

    private func begin(_ call: CAPPluginCall) {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.mixWithOthers, .defaultToSpeaker, .allowBluetoothA2DP])
            try session.setActive(true)
        } catch { restoreSession(); call.reject("Audio session: \(error.localizedDescription)", "FAILED"); return }
        let eng = AVAudioEngine()
        let input = eng.inputNode
        let fmt = input.outputFormat(forBus: 0)
        guard fmt.sampleRate > 0, fmt.channelCount > 0 else { restoreSession(); call.reject("No microphone input", "NO_INPUT"); return }
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("listen", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let u = dir.appendingPathComponent("listen-\(Int(Date().timeIntervalSince1970)).wav")
        let settings: [String: Any] = [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: fmt.sampleRate, AVNumberOfChannelsKey: 1,
                                       AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false]
        let f: AVAudioFile
        do { f = try AVAudioFile(forWriting: u, settings: settings, commonFormat: .pcmFormatFloat32, interleaved: false) }
        catch { restoreSession(); call.reject("Recording file: \(error.localizedDescription)", "FAILED"); return }
        let mono = f.processingFormat
        lock.lock(); levels = []; samples = 0; peak = 0; acc = 0; accN = 0; interrupted = false; rate = fmt.sampleRate; file = f; lock.unlock()
        input.installTap(onBus: 0, bufferSize: 4096, format: fmt) { [weak self] buf, _ in
            guard let self = self, let ch = buf.floatChannelData else { return }
            let n = Int(buf.frameLength)
            guard n > 0, let out = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: AVAudioFrameCount(n)), let o = out.floatChannelData else { return }
            out.frameLength = AVAudioFrameCount(n)
            let src = ch[0], dst = o[0]
            self.lock.lock()
            defer { self.lock.unlock() }
            guard let fl = self.file, Double(self.samples) < self.maxSeconds * self.rate else { return }
            var pk = self.peak
            for i in 0..<n {
                let v = src[i]; dst[i] = v
                let d = Double(v); self.acc += d * d; self.accN += 1
                if abs(d) > pk { pk = abs(d) }
                if self.accN == 4096 { self.levels.append(10 * log10(self.acc / 4096 + 1e-12)); self.acc = 0; self.accN = 0 }
            }
            self.peak = pk; self.samples += n
            try? fl.write(from: out)
        }
        eng.prepare()
        do { try eng.start() } catch {
            input.removeTap(onBus: 0); lock.lock(); file = nil; lock.unlock(); try? FileManager.default.removeItem(at: u)
            restoreSession(); call.reject("Microphone: \(error.localizedDescription)", "FAILED"); return
        }
        engine = eng; url = u
        NotificationCenter.default.addObserver(self, selector: #selector(onInterrupt(_:)), name: AVAudioSession.interruptionNotification, object: session)
        call.resolve(["sampleRate": fmt.sampleRate])
    }

    @objc private func onInterrupt(_ n: Notification) {
        guard let t = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, t == AVAudioSession.InterruptionType.began.rawValue else { return }
        lock.lock(); interrupted = true; lock.unlock()
    }

    @objc func status(_ call: CAPPluginCall) {
        lock.lock()
        let db = levels; levels = []
        let s = samples, p = peak, r = rate
        peak = 0
        let stopped = interrupted || file == nil || Double(s) >= maxSeconds * r
        lock.unlock()
        let dbs: JSArray = db.map { v -> JSValue in v }
        call.resolve(["samples": s, "sampleRate": r, "db": dbs, "peak": p, "stopped": stopped])
    }

    @objc func stop(_ call: CAPPluginCall) {
        let keep = call.getBool("keep") ?? false
        let from = call.getDouble("from") ?? 0
        let to = call.getDouble("to") ?? -1
        DispatchQueue.main.async {
            if let eng = self.engine { eng.inputNode.removeTap(onBus: 0); eng.stop() }
            self.engine = nil
            NotificationCenter.default.removeObserver(self, name: AVAudioSession.interruptionNotification, object: nil)
            self.lock.lock(); self.file = nil; self.lock.unlock()       // releasing the file finishes the WAV
            self.restoreSession()
            guard let u = self.url else { call.resolve([:]); return }
            self.url = nil
            if !keep { try? FileManager.default.removeItem(at: u); call.resolve([:]); return }
            let out = u.deletingPathExtension().appendingPathExtension("m4a")
            try? FileManager.default.removeItem(at: out)
            guard let export = AVAssetExportSession(asset: AVURLAsset(url: u), presetName: AVAssetExportPresetAppleM4A) else {
                try? FileManager.default.removeItem(at: u); call.reject("Cannot keep the recording", "EXPORT"); return
            }
            export.outputURL = out
            export.outputFileType = .m4a
            if to > from {
                export.timeRange = CMTimeRange(start: CMTime(seconds: max(0, from), preferredTimescale: 48000),
                                               end: CMTime(seconds: to, preferredTimescale: 48000))
            }
            export.exportAsynchronously {
                try? FileManager.default.removeItem(at: u)
                if export.status == .completed { call.resolve(["path": out.absoluteString]) }
                else { call.reject("Saving failed: \(export.error?.localizedDescription ?? "unknown")", "EXPORT") }
            }
        }
    }

    // back to how the app plays (AppDelegate: .playback), and let the other app know it may carry on as before
    private func restoreSession() {
        let s = AVAudioSession.sharedInstance()
        try? s.setActive(false, options: .notifyOthersOnDeactivation)
        try? s.setCategory(.playback, mode: .default, options: [])
    }
}
