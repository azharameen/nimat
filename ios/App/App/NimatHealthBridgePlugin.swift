import Foundation
import Capacitor
import HealthKit
import UIKit

@objc(NimatHealthBridgePlugin)
public class NimatHealthBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NimatHealthBridgePlugin"
    public let jsName = "NimatHealthBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getCapabilities", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readTodaySnapshot", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "writeHydration", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openHealthSettings", returnType: CAPPluginReturnPromise),
    ]

    private let healthStore = HKHealthStore()

    private func readTypes() -> Set<HKObjectType> {
        var types = Set<HKObjectType>()
        if let steps = HKObjectType.quantityType(forIdentifier: .stepCount) { types.insert(steps) }
        if let water = HKObjectType.quantityType(forIdentifier: .dietaryWater) { types.insert(water) }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        if let hr = HKObjectType.quantityType(forIdentifier: .heartRate) { types.insert(hr) }
        if let kcal = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) { types.insert(kcal) }
        return types
    }

    private func writeTypes() -> Set<HKSampleType> {
        var types = Set<HKSampleType>()
        if let water = HKObjectType.quantityType(forIdentifier: .dietaryWater) { types.insert(water) }
        return types
    }

    private func permissionMap(status: String) -> [String: String] {
        return [
            "steps": status,
            "hydration": status,
            "sleep": status,
            "sitting": "granted",
            "heartRate": status,
            "activeCalories": status,
        ]
    }

    @objc func getCapabilities(_ call: CAPPluginCall) {
        let available = HKHealthStore.isHealthDataAvailable()
        if !available {
            call.resolve([
                "available": false,
                "connected": false,
                "unavailableReason": "Apple HealthKit is unavailable on this device.",
                "permissions": permissionMap(status: "unavailable"),
            ])
            return
        }

        let waterWrite = HKObjectType.quantityType(forIdentifier: .dietaryWater)
        let writeAuth = waterWrite.map { healthStore.authorizationStatus(for: $0) } ?? .notDetermined
        let connected = writeAuth == .sharingAuthorized

        call.resolve([
            "available": true,
            "connected": connected,
            "permissions": permissionMap(status: connected ? "granted" : "not_determined"),
        ])
    }

    @objc func requestPermissions(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve([
                "available": false,
                "connected": false,
                "unavailableReason": "Apple HealthKit is unavailable on this device.",
                "permissions": permissionMap(status: "unavailable"),
            ])
            return
        }

        healthStore.requestAuthorization(toShare: writeTypes(), read: readTypes()) { success, error in
            if let error = error {
                call.reject(error.localizedDescription)
                return
            }
            call.resolve([
                "available": true,
                "connected": success,
                "permissions": self.permissionMap(status: success ? "granted" : "denied"),
            ])
        }
    }

    @objc func readTodaySnapshot(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else {
            call.resolve([:])
            return
        }

        let calendar = Calendar.current
        let now = Date()
        let startOfDay = calendar.startOfDay(for: now)
        let predicate = HKQuery.predicateForSamples(withStart: startOfDay, end: now, options: .strictStartDate)

        let group = DispatchGroup()
        var snapshot: [String: Any] = [:]

        func sumQuantity(_ id: HKQuantityTypeIdentifier, unit: HKUnit, key: String, multiplier: Double = 1.0) {
            guard let qType = HKQuantityType.quantityType(forIdentifier: id) else { return }
            group.enter()
            let query = HKStatisticsQuery(quantityType: qType, quantitySamplePredicate: predicate, options: .cumulativeSum) { _, result, _ in
                if let sum = result?.sumQuantity() {
                    snapshot[key] = Int(round(sum.doubleValue(for: unit) * multiplier))
                }
                group.leave()
            }
            healthStore.execute(query)
        }

        sumQuantity(.stepCount, unit: .count(), key: "steps")
        sumQuantity(.dietaryWater, unit: .literUnit(with: .milli), key: "hydrationMl")
        sumQuantity(.activeEnergyBurned, unit: .kilocalorie(), key: "activeCaloriesKcal")

        if let hrType = HKQuantityType.quantityType(forIdentifier: .heartRate) {
            group.enter()
            let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
            let query = HKSampleQuery(sampleType: hrType, predicate: predicate, limit: 1, sortDescriptors: [sort]) { _, samples, _ in
                if let sample = samples?.first as? HKQuantitySample {
                    let bpmUnit = HKUnit.count().unitDivided(by: .minute())
                    snapshot["heartRateBpm"] = Int(round(sample.quantity.doubleValue(for: bpmUnit)))
                }
                group.leave()
            }
            healthStore.execute(query)
        }

        if let sleepType = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) {
            group.enter()
            let sleepStart = calendar.date(byAdding: .hour, value: -18, to: now) ?? startOfDay
            let sleepPred = HKQuery.predicateForSamples(withStart: sleepStart, end: now, options: [])
            let query = HKSampleQuery(sampleType: sleepType, predicate: sleepPred, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, _ in
                var totalMinutes = 0.0
                if let catSamples = samples as? [HKCategorySample] {
                    for s in catSamples {
                        if s.value != HKCategoryValueSleepAnalysis.inBed.rawValue &&
                            s.value != HKCategoryValueSleepAnalysis.awake.rawValue {
                            totalMinutes += s.endDate.timeIntervalSince(s.startDate) / 60.0
                        }
                    }
                }
                if totalMinutes > 0 {
                    snapshot["sleepMinutes"] = Int(round(totalMinutes))
                }
                group.leave()
            }
            healthStore.execute(query)
        }

        group.notify(queue: .main) {
            call.resolve(snapshot)
        }
    }

    @objc func writeHydration(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable(),
              let amountMl = call.getDouble("amountMl"),
              amountMl > 0,
              let waterType = HKQuantityType.quantityType(forIdentifier: .dietaryWater) else {
            call.resolve(["written": false])
            return
        }
        let now = Date()
        let quantity = HKQuantity(unit: .literUnit(with: .milli), doubleValue: amountMl)
        let sample = HKQuantitySample(type: waterType, quantity: quantity, start: now, end: now)
        healthStore.save(sample) { success, _ in
            call.resolve(["written": success])
        }
    }

    @objc func openHealthSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: "x-apple-health://") {
                UIApplication.shared.open(url, options: [:]) { opened in
                    call.resolve(["opened": opened])
                }
            } else {
                call.resolve(["opened": false])
            }
        }
    }
}
