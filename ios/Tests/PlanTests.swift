import XCTest
@testable import Lock

final class PlanTests: XCTestCase {
    private var calendar = Calendar(identifier: .gregorian)
    private func at(_ h: Int, _ m: Int = 0, day: Int = 4) -> Date {
        calendar.date(from: DateComponents(year: 2027, month: 1, day: day, hour: h, minute: m))!
    }
    private func plan(_ list: (Date, Date)..., on: Bool = true) -> Plan {
        Plan(on: on, waits: list.map { [$0.0.timeIntervalSince1970 * 1000, $0.1.timeIntervalSince1970 * 1000] })
    }

    func testWaitsInsideAWindowOnly() {
        let p = plan((at(4), at(0, day: 5)))
        XCTAssertFalse(p.waiting(at(3, 59)))
        XCTAssertTrue(p.waiting(at(4)))
        XCTAssertTrue(p.waiting(at(23, 59)))
        XCTAssertFalse(p.waiting(at(0, day: 5)))
    }
    func testOffAndEmptyAreOpen() {
        XCTAssertFalse(plan((at(4), at(23)), on: false).waiting(at(12)))
        XCTAssertFalse(Plan(on: true).waiting(at(12)))
        XCTAssertFalse(Plan(on: true, waits: [[1]]).waiting(at(12)))
    }
    func testEarnedMinutesEndAndLockAgain() {
        let p = plan((at(12, 10), at(0, day: 5)), (at(4, day: 5), at(0, day: 6)))
        XCTAssertFalse(p.waiting(at(12, 5)))
        XCTAssertEqual(p.again(after: at(12, 5), calendar: calendar), at(12, 10))
        XCTAssertTrue(p.waiting(at(12, 10)))
        // Tomorrow is the daily wake-up's job.
        XCTAssertNil(p.again(after: at(12, 10), calendar: calendar))
    }
    func testSurvivesSaving() throws {
        let p = plan((at(4), at(23)))
        XCTAssertEqual(try JSONDecoder().decode(Plan.self, from: JSONEncoder().encode(p)), p)
    }
}
