import Capacitor
import HealthKit

// Saves finished meditations to Apple Health as Mindful Minutes. Write-only: SwamiGPT never reads
// anything from Health, and nothing written here leaves the phone. The website's code calls it as
// "SwamiHealth" (src/lib/health.ts), only after the person turns it on in Settings.
@objc(HealthPlugin)
public class HealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HealthPlugin"
    public let jsName = "SwamiHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAccess", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveMindful", returnType: CAPPluginReturnPromise),
    ]

    private let store = HKHealthStore()
    private let mindful = HKObjectType.categoryType(forIdentifier: .mindfulSession)!

    // Health isn't on every device (for example some iPads)
    @objc func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": HKHealthStore.isHealthDataAvailable()])
    }

    // Shows Apple's own permission sheet (once); afterwards the person changes it in the Health app
    @objc func requestAccess(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve(["granted": false])
            return
        }
        store.requestAuthorization(toShare: [mindful], read: []) { _, _ in
            let granted = self.store.authorizationStatus(for: self.mindful) == .sharingAuthorized
            call.resolve(["granted": granted])
        }
    }

    // start and end: milliseconds since 1970, as JavaScript's Date.now() gives them
    @objc func saveMindful(_ call: CAPPluginCall) {
        guard let start = call.getDouble("start"), let end = call.getDouble("end"), end > start else {
            call.reject("start and end are needed")
            return
        }
        guard store.authorizationStatus(for: mindful) == .sharingAuthorized else {
            call.resolve(["saved": false])
            return
        }
        let sample = HKCategorySample(
            type: mindful,
            value: HKCategoryValue.notApplicable.rawValue,
            start: Date(timeIntervalSince1970: start / 1000),
            end: Date(timeIntervalSince1970: end / 1000)
        )
        store.save(sample) { ok, _ in
            call.resolve(["saved": ok])
        }
    }
}

// The app's web view, with SwamiGPT's own native extras registered
class AppViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(HealthPlugin())
    }
}
