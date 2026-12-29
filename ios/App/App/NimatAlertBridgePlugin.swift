import Foundation
import Capacitor
import UserNotifications
import UIKit

@objc(NimatAlertBridgePlugin)
public class NimatAlertBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NimatAlertBridgePlugin"
    public let jsName = "NimatAlertBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getDeviceNotificationCapabilities", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openAppNotificationSettings", returnType: CAPPluginReturnPromise),
    ]

    override public func load() {
        super.load()
        installBundledSoundIntoLibrary()
    }

    private func installBundledSoundIntoLibrary() {
        guard let fm = FileManager.default as FileManager?,
              let libraryDir = fm.urls(for: .libraryDirectory, in: .userDomainMask).first else {
            return
        }
        let soundsDir = libraryDir.appendingPathComponent("Sounds", isDirectory: true)
        let targetUrl = soundsDir.appendingPathComponent("nimat_chime.wav")
        if fm.fileExists(atPath: targetUrl.path) {
            return
        }
        guard let bundleSound = Bundle.main.url(forResource: "nimat_chime", withExtension: "wav")
            ?? Bundle.main.url(forResource: "nimat_chime", withExtension: "wav", subdirectory: "public/sounds") else {
            return
        }
        do {
            try fm.createDirectory(at: soundsDir, withIntermediateDirectories: true)
            try fm.copyItem(at: bundleSound, to: targetUrl)
        } catch {
            // Non-fatal fallback to system default notification sound
        }
    }

    @objc func getDeviceNotificationCapabilities(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let timeSensitiveGranted: Bool
            if #available(iOS 15.0, *) {
                timeSensitiveGranted = settings.timeSensitiveSetting == .enabled
            } else {
                timeSensitiveGranted = true
            }
            call.resolve([
                "exactAlarmGranted": true,
                "dndPolicyGranted": timeSensitiveGranted,
                "timeSensitiveGranted": timeSensitiveGranted,
                "dndActive": false,
                "ringerMode": "unknown",
                "soundEnabled": settings.soundSetting == .enabled,
            ])
        }
    }

    @objc func openAppNotificationSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let targetString: String
            if #available(iOS 16.0, *) {
                targetString = UIApplication.openNotificationSettingsURLString
            } else {
                targetString = UIApplication.openSettingsURLString
            }
            if let url = URL(string: targetString) {
                UIApplication.shared.open(url)
            }
            call.resolve()
        }
    }
}
