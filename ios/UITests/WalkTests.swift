import XCTest

/// Walks through the app the way someone would, and keeps a picture of each step.
final class WalkTests: XCTestCase {
    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    func testFirstVisitAndBack() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let skip = app.buttons["Use it without an account"]
        XCTAssertTrue(skip.waitForExistence(timeout: 60))
        sleep(2)
        shot("1 welcome")
        skip.tap()
        let open = app.buttons["Open the app"]
        XCTAssertTrue(open.waitForExistence(timeout: 20))
        open.tap()
        let gym = app.buttons["Gym"]
        XCTAssertTrue(gym.waitForExistence(timeout: 20))
        sleep(1)
        shot("2 today")

        // Closed and opened again, it still knows.
        app.terminate()
        XCTAssertTrue(app.wait(for: .notRunning, timeout: 30))
        app.launch()
        XCTAssertTrue(gym.waitForExistence(timeout: 60))
        gym.tap()
        let first = app.buttons.containing(NSPredicate(format: "label BEGINSWITH 'Workout first'")).firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 20))
        sleep(1)
        shot("3 gym")
        first.tap()
        XCTAssertTrue(app.switches["Wait for my workout"].waitForExistence(timeout: 20))
        sleep(1)
        shot("4 block")
    }
}
