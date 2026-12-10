// StikkoDrum's own iPhone code, added to the Capacitor project by scripts/build-ios.sh (appended to
// AppDelegate.swift, so no change to the Xcode project's file list is needed).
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

// The app's web view controller, which registers our plugins (set in Main.storyboard by build-ios.sh)
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MusicPickerPlugin())
    }
}
