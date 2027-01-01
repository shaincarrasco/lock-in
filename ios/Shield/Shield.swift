import ManagedSettings
import ManagedSettingsUI
import UIKit

/// What someone sees when they open an app that waits.
final class Shield: ShieldConfigurationDataSource {
    private let bone = UIColor(red: 0.957, green: 0.949, blue: 0.922, alpha: 1)

    private var screen: ShieldConfiguration {
        ShieldConfiguration(
            backgroundBlurStyle: nil,
            backgroundColor: UIColor(red: 0.035, green: 0.047, blue: 0.059, alpha: 1),
            icon: UIImage(named: "Mark", in: Bundle(for: Shield.self), with: nil),
            title: .init(text: "Workout first.", color: bone),
            subtitle: .init(text: "This opens again when your workout is saved. Or do a push-up for every minute you want.", color: bone.withAlphaComponent(0.72)),
            primaryButtonLabel: .init(text: "Open Lock", color: .white),
            primaryButtonBackgroundColor: UIColor(red: 0.173, green: 0.42, blue: 0.82, alpha: 1),
            secondaryButtonLabel: .init(text: "Not now", color: bone)
        )
    }

    override func configuration(shielding application: Application) -> ShieldConfiguration { screen }
    override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { screen }
    override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { screen }
    override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { screen }
}
