import AppKit

// Keep the one-time pairing URL in memory, out of shell arguments and logs.
final class Preview: NSObject, NSApplicationDelegate {
    let server = Process()
    let output = Pipe()
    let root = FileManager.default.homeDirectoryForCurrentUser
        .appendingPathComponent("Library/Application Support/T3 Plane Preview")
    var ready = false
    var stopping = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu()
        let item = menu.addItem(withTitle: "Preview", action: nil, keyEquivalent: "")
        item.submenu = NSMenu()
        item.submenu?.addItem(withTitle: "Quit T3 Plane Preview", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        NSApp.mainMenu = menu
        let data = root.appendingPathComponent("state")
        server.executableURL = URL(fileURLWithPath: "/opt/homebrew/bin/node")
        server.arguments = [root.appendingPathComponent("39525b3/bin.mjs").path,
                            "--base-dir", data.path, "--host", "127.0.0.1", "--port", "38591", "--no-browser"]
        server.currentDirectoryURL = root.appendingPathComponent("workspace")
        server.environment = ProcessInfo.processInfo.environment.merging([
            "T3CODE_HOME": data.path, "T3CODE_LAN": "false", "T3CODE_TELEMETRY_ENABLED": "false",
            "T3CODE_TAILSCALE_SERVE": "false", "NO_COLOR": "1",
            "PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
        ]) { _, new in new }
        server.standardOutput = output
        server.standardError = FileHandle.nullDevice
        server.standardInput = FileHandle.nullDevice
        server.terminationHandler = { _ in DispatchQueue.main.async { self.failed() } }
        do { try server.run() } catch { failed(); return }
        DispatchQueue.global().async {
            var pending = Data()
            while true {
                let data = self.output.fileHandleForReading.availableData
                if data.isEmpty { break }
                pending.append(data)
                while let end = pending.firstIndex(of: 10) {
                    let line = String(decoding: pending[..<end], as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
                    pending.removeSubrange(...end)
                    guard line.hasPrefix("pairingUrl: "), let url = URL(string: String(line.dropFirst(12))),
                          url.scheme == "http", ["127.0.0.1", "localhost"].contains(url.host),
                          url.port == 38591, url.path == "/pair", url.fragment?.hasPrefix("token=") == true else { continue }
                    DispatchQueue.main.async {
                        if !self.ready {
                            self.ready = true
                            NSWorkspace.shared.open(url)
                        }
                    }
                }
                if pending.count > 65536 { pending.removeAll() }
            }
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if ready { NSWorkspace.shared.open(URL(string: "http://127.0.0.1:38591/")!) }
        return false
    }

    func failed() {
        guard !stopping else { return }
        let alert = NSAlert()
        alert.messageText = "The Plane preview stopped. Check local port 38591 and the Node installation."
        alert.runModal()
        NSApp.terminate(nil)
    }

    func applicationWillTerminate(_ notification: Notification) {
        stopping = true
        if server.isRunning { server.terminate() }
    }
}

let app = NSApplication.shared
let preview = Preview()
app.delegate = preview
app.setActivationPolicy(.regular)
app.run()
