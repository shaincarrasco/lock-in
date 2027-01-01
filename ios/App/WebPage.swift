import SwiftUI
import WebKit

/// The whole screen is the page. Everything it needs is inside the app, so it opens with no signal.
struct WebPage: UIViewRepresentable {
    let desk: Desk

    func makeCoordinator() -> Guard { Guard() }

    func makeUIView(context: Context) -> WKWebView {
        let view = Self.make(desk)
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.load(URLRequest(url: Files.start))
        return view
    }
    func updateUIView(_: WKWebView, context _: Context) {}

    static func make(_ desk: Desk) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: Files.scheme)
        config.allowsInlineMediaPlayback = true
        config.userContentController.addScriptMessageHandler(desk, contentWorld: .page, name: "lock")
        config.userContentController.addUserScript(.init(source: Kept.restore, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = UIColor(named: "Slate")
        view.scrollView.backgroundColor = UIColor(named: "Slate")
        // The page keeps clear of the notch and the home bar by itself.
        view.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        view.isInspectable = true
        #endif
        desk.web = view
        return view
    }
}

/// Keeps the page inside the app. Any other address opens in Safari.
final class Guard: NSObject, WKNavigationDelegate, WKUIDelegate {
    func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if url.scheme == Files.scheme || url.absoluteString == "about:blank" { return .allow }
        if ["https", "blob"].contains(url.scheme ?? ""), action.navigationType == .linkActivated, url.scheme == "https" {
            await UIApplication.shared.open(url)
        }
        return .cancel
    }
    /// Links that ask for a new window.
    func webView(_: WKWebView, createWebViewWith _: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures _: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }
    /// iOS has asked for the camera itself by now. Asking a second time for the page would only confuse.
    func webView(_: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame _: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        origin.protocol == Files.scheme && type == .camera ? .grant : .deny
    }
    /// iOS stops the page to save memory now and then. Without this the screen stays empty.
    func webViewWebContentProcessDidTerminate(_ view: WKWebView) { view.load(URLRequest(url: Files.start)) }
}
