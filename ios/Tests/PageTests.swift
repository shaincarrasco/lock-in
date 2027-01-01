import FamilyControls
import UserNotifications
import WebKit
import XCTest
@testable import Lock

/// The page has to get everything from inside the app, with the rights a website would have.
@MainActor
final class PageTests: XCTestCase {
    private func run(_ js: String) async throws -> Any? {
        let view = WebPage.make(Desk())
        view.load(URLRequest(url: Files.start))
        var drawn = false
        for _ in 0 ..< 600 {
            try await Task.sleep(for: .milliseconds(100))
            if (try? await view.evaluateJavaScript("!!document.querySelector('main, [data-hold]')")) as? Bool == true { drawn = true; break }
        }
        XCTAssertTrue(drawn, "The page never showed up")
        return try await view.callAsyncJavaScript(js, contentWorld: .page)
    }

    func testPageDrawsAndMayUseTheCamera() async throws {
        let said = try await run("return [isSecureContext, !!navigator.mediaDevices?.getUserMedia, document.querySelectorAll('button').length > 0].join()") as? String
        XCTAssertEqual(said, "true,true,true")
    }
    func testFormCheckEngineStarts() async throws {
        let said = try await run("""
        const r = await fetch('/pose/vision_wasm_internal.wasm')
        const m = await WebAssembly.compileStreaming(r)
        const model = await fetch('/pose/pose_landmarker_full.task')
        return [r.headers.get('content-type'), WebAssembly.Module.exports(m).length > 0, (await model.blob()).size > 5000000].join()
        """) as? String
        XCTAssertEqual(said, "application/wasm,true,true")
    }
    func testFoodTableLoadsAndMissingFilesSayso() async throws {
        let said = try await run("return [(await fetch('/data/usda.json')).ok, (await fetch('/../Info.plist')).status, (await fetch('/nope')).status].join()") as? String
        XCTAssertEqual(said, "true,404,404")
    }
    func testTiming() async throws {
        let clock = ContinuousClock()
        let a = clock.measure { _ = AuthorizationCenter.shared.authorizationStatus }
        let b = clock.measure { _ = Gate.picked }
        let c = await clock.measure { _ = await UNUserNotificationCenter.current().notificationSettings() }
        let d = clock.measure { _ = Desk() }
        let e = await clock.measure { _ = await UNUserNotificationCenter.current().pendingNotificationRequests() }
        print("TIMING screen \(a) picked \(b) bell \(c) desk \(d) pending \(e)")
        let said = try await run("const t = performance.now(); await webkit.messageHandlers.lock.postMessage({ act: 'status' }); return performance.now() - t")
        print("TIMING ask \(said ?? 0)")
    }
    func testSwiftAnswers() async throws {
        let said = try await run("return Object.keys(await webkit.messageHandlers.lock.postMessage({ act: 'status' })).sort().join()") as? String
        XCTAssertEqual(said, "allowed,notify,on,picked")
    }
}
