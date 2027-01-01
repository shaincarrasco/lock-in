import Foundation
import WebKit

/// Hands the page its own files from inside the app. `localhost` is what makes WebKit allow the camera.
final class Files: NSObject, WKURLSchemeHandler {
    static let scheme = "lock-app"
    static let start = URL(string: "\(scheme)://localhost/index.html")!
    private static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json", "svg": "image/svg+xml", "png": "image/png", "woff2": "font/woff2", "wasm": "application/wasm",
    ]
    private let root = Bundle.main.bundleURL.appending(path: "dist-ios").standardizedFileURL
    private var open = Set<ObjectIdentifier>()

    func webView(_: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path().removingPercentEncoding ?? "/"
        let file = root.appending(path: path == "/" ? "index.html" : path).standardizedFileURL
        let id = ObjectIdentifier(task)
        open.insert(id)
        Task.detached(priority: .userInitiated) { [root] in
            let data = file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file, options: .mappedIfSafe) : nil
            await MainActor.run {
                // Answering a task the page gave up on crashes.
                guard self.open.remove(id) != nil else { return }
                let answer = HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: [
                    "content-type": Self.types[file.pathExtension] ?? "application/octet-stream",
                    "content-length": String(data?.count ?? 0),
                    "cache-control": "no-cache",
                ])!
                task.didReceive(answer)
                task.didReceive(data ?? Data())
                task.didFinish()
            }
        }
    }
    func webView(_: WKWebView, stop task: WKURLSchemeTask) { open.remove(ObjectIdentifier(task)) }
}

/// A second copy of the log, outside the page's own storage. It is only read when that storage is empty.
enum Kept {
    private static var file: URL { URL.applicationSupportDirectory.appending(path: "log.json") }

    static func save(_ text: String) {
        try? FileManager.default.createDirectory(at: .applicationSupportDirectory, withIntermediateDirectories: true)
        try? Data(text.utf8).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
    static var restore: String {
        guard let text = try? String(contentsOf: file, encoding: .utf8),
              let quoted = try? JSONEncoder().encode(text), let safe = String(data: quoted, encoding: .utf8) else { return "" }
        return "try{localStorage.getItem('lock-in')||localStorage.setItem('lock-in',\(safe))}catch{}"
    }
}
