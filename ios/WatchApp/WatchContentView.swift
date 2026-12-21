import SwiftUI
#if canImport(WatchKit)
import WatchKit
#endif

// MARK: - Palette (Serene Emerald & Parchment)

private enum NimatWatchPalette {
    static let background = Color(red: 0.05, green: 0.14, blue: 0.11)
    static let surface = Color(red: 0.08, green: 0.21, blue: 0.17)
    static let emeraldAccent = Color(red: 0.20, green: 0.65, blue: 0.49)
    static let parchment = Color(red: 0.96, green: 0.93, blue: 0.86)
    static let parchmentMuted = Color(red: 0.80, green: 0.77, blue: 0.69)
}

// MARK: - Models

struct WatchPrayerItem: Identifiable {
    let id: String
    let name: String
    let arabicName: String
    let time: String
    let isNext: Bool
}

enum DhikrPhrase: String, CaseIterable, Identifiable {
    case subhanAllah = "SubhanAllah"
    case alhamdulillah = "Alhamdulillah"
    case allahuAkbar = "Allahu Akbar"

    var id: String { rawValue }

    var arabic: String {
        switch self {
        case .subhanAllah:
            return "سُبْحَانَ اللَّهِ"
        case .alhamdulillah:
            return "الْحَمْدُ لِلَّهِ"
        case .allahuAkbar:
            return "اللَّهُ أَكْبَرُ"
        }
    }

    var meaning: String {
        switch self {
        case .subhanAllah:
            return "Glory be to Allah"
        case .alhamdulillah:
            return "All praise is due to Allah"
        case .allahuAkbar:
            return "Allah is the Greatest"
        }
    }
}

// MARK: - Root Watch View

struct WatchContentView: View {
    var body: some View {
        TabView {
            PrayerSummaryView()
            TasbeehView()
        }
        .tabViewStyle(.page)
        .background(NimatWatchPalette.background)
    }
}

// MARK: - Prayer Summary View

struct PrayerSummaryView: View {
    /// Sample reference schedule. Replace with `WatchConnectivity` synced values
    /// from the companion iOS app (`com.ibdalabs.nimat`).
    private let prayers: [WatchPrayerItem] = [
        WatchPrayerItem(id: "fajr", name: "Fajr", arabicName: "الفجر", time: "05:18", isNext: false),
        WatchPrayerItem(id: "dhuhr", name: "Dhuhr", arabicName: "الظهر", time: "12:24", isNext: false),
        WatchPrayerItem(id: "asr", name: "Asr", arabicName: "العصر", time: "15:46", isNext: true),
        WatchPrayerItem(id: "maghrib", name: "Maghrib", arabicName: "المغرب", time: "18:19", isNext: false),
        WatchPrayerItem(id: "isha", name: "Isha", arabicName: "العشاء", time: "19:42", isNext: false)
    ]

    private var nextPrayer: WatchPrayerItem? {
        prayers.first(where: { $0.isNext }) ?? prayers.first
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if let next = nextPrayer {
                    VStack(spacing: 2) {
                        Text("NEXT SALAH")
                            .font(.system(size: 10, weight: .semibold, design: .rounded))
                            .tracking(0.8)
                            .foregroundStyle(NimatWatchPalette.emeraldAccent)

                        HStack(alignment: .firstTextBaseline, spacing: 6) {
                            Text(next.name)
                                .font(.headline)
                                .foregroundStyle(NimatWatchPalette.parchment)
                            Text(next.time)
                                .font(.title3.monospacedDigit().weight(.semibold))
                                .foregroundStyle(NimatWatchPalette.parchment)
                        }

                        Text(next.arabicName)
                            .font(.footnote)
                            .foregroundStyle(NimatWatchPalette.parchmentMuted)
                            .environment(\.layoutDirection, .rightToLeft)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 8)
                    .padding(.horizontal, 10)
                    .background(
                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                            .fill(NimatWatchPalette.surface)
                            .overlay(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .strokeBorder(NimatWatchPalette.emeraldAccent.opacity(0.6), lineWidth: 1)
                            )
                    )
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel("Next prayer \(next.name) at \(next.time)")
                }

                VStack(spacing: 4) {
                    ForEach(prayers) { prayer in
                        HStack {
                            Text(prayer.name)
                                .font(.footnote.weight(prayer.isNext ? .semibold : .regular))
                                .foregroundStyle(
                                    prayer.isNext ? NimatWatchPalette.emeraldAccent : NimatWatchPalette.parchment
                                )
                            Spacer()
                            Text(prayer.time)
                                .font(.footnote.monospacedDigit())
                                .foregroundStyle(
                                    prayer.isNext ? NimatWatchPalette.parchment : NimatWatchPalette.parchmentMuted
                                )
                        }
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(
                            RoundedRectangle(cornerRadius: 8, style: .continuous)
                                .fill(prayer.isNext ? NimatWatchPalette.emeraldAccent.opacity(0.18) : Color.clear)
                        )
                        .accessibilityElement(children: .combine)
                        .accessibilityLabel("\(prayer.name), \(prayer.time)\(prayer.isNext ? ", next prayer" : "")")
                    }
                }

                Text("Ready for WatchConnectivity sync")
                    .font(.system(size: 10, design: .rounded))
                    .foregroundStyle(NimatWatchPalette.parchmentMuted.opacity(0.85))
                    .multilineTextAlignment(.center)
                    .padding(.top, 2)
            }
            .padding(.horizontal, 6)
            .padding(.bottom, 8)
        }
        .background(NimatWatchPalette.background)
    }
}

// MARK: - Interactive Tasbeeh View

struct TasbeehView: View {
    private let targetCount = 33

    @State private var selectedPhrase: DhikrPhrase = .subhanAllah
    @State private var count: Int = 0

    private var progress: Double {
        min(Double(count) / Double(targetCount), 1.0)
    }

    var body: some View {
        VStack(spacing: 8) {
            Picker("Dhikr", selection: $selectedPhrase) {
                ForEach(DhikrPhrase.allCases) { phrase in
                    Text(phrase.rawValue).tag(phrase)
                }
            }
            .pickerStyle(.navigationLink)
            .tint(NimatWatchPalette.emeraldAccent)
            .onChange(of: selectedPhrase) { _, _ in
                count = 0
                playHaptic(.click)
            }

            Button(action: increment) {
                ZStack {
                    Circle()
                        .stroke(NimatWatchPalette.surface, lineWidth: 8)

                    Circle()
                        .trim(from: 0, to: progress)
                        .stroke(
                            NimatWatchPalette.emeraldAccent,
                            style: StrokeStyle(lineWidth: 8, lineCap: .round)
                        )
                        .rotationEffect(.degrees(-90))
                        .animation(.easeOut(duration: 0.15), value: progress)

                    VStack(spacing: 2) {
                        Text(selectedPhrase.arabic)
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(NimatWatchPalette.parchment)
                            .environment(\.layoutDirection, .rightToLeft)
                            .lineLimit(1)
                            .minimumScaleFactor(0.75)

                        Text("\(count)")
                            .font(.system(size: 32, weight: .bold, design: .rounded).monospacedDigit())
                            .foregroundStyle(NimatWatchPalette.parchment)

                        Text("of \(targetCount)")
                            .font(.system(size: 11, design: .rounded))
                            .foregroundStyle(NimatWatchPalette.parchmentMuted)
                    }
                    .padding(10)
                }
                .frame(width: 112, height: 112)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Count \(selectedPhrase.rawValue), \(count) of \(targetCount)")
            .accessibilityHint("Double tap to increment tasbeeh counter")

            HStack(spacing: 12) {
                Button(action: reset) {
                    Label("Reset", systemImage: "arrow.counterclockwise")
                        .font(.caption2.weight(.medium))
                }
                .buttonStyle(.bordered)
                .tint(NimatWatchPalette.parchmentMuted)
                .accessibilityLabel("Reset counter")
            }
        }
        .padding(.horizontal, 6)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(NimatWatchPalette.background)
    }

    private func increment() {
        count += 1
        if count == targetCount {
            playHaptic(.success)
        } else {
            playHaptic(.click)
        }
    }

    private func reset() {
        count = 0
        playHaptic(.click)
    }

    private func playHaptic(_ type: HapticType) {
        #if canImport(WatchKit)
        switch type {
        case .click:
            WKInterfaceDevice.current().play(.click)
        case .success:
            WKInterfaceDevice.current().play(.success)
        }
        #endif
    }

    private enum HapticType {
        case click
        case success
    }
}

#Preview {
    WatchContentView()
}
