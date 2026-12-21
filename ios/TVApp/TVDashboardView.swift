import SwiftUI

// MARK: - Palette (Serene Emerald & Parchment)

private enum NimatTVPalette {
    static let backgroundTop = Color(red: 0.04, green: 0.13, blue: 0.10)
    static let backgroundBottom = Color(red: 0.02, green: 0.08, blue: 0.06)
    static let surface = Color(red: 0.07, green: 0.20, blue: 0.16)
    static let surfaceElevated = Color(red: 0.10, green: 0.27, blue: 0.21)
    static let emeraldAccent = Color(red: 0.24, green: 0.72, blue: 0.54)
    static let parchment = Color(red: 0.96, green: 0.93, blue: 0.86)
    static let parchmentMuted = Color(red: 0.80, green: 0.77, blue: 0.69)
}

// MARK: - Models

struct TVPrayerItem: Identifiable, Hashable {
    let id: String
    let name: String
    let arabicName: String
    let time: String
    let isNext: Bool
}

// MARK: - Dashboard View

struct TVDashboardView: View {
    @FocusState private var focusedPrayerID: String?

    /// Reference prayer schedule ready to be replaced by a live Masjid/location feed.
    private let prayers: [TVPrayerItem] = [
        TVPrayerItem(id: "fajr", name: "Fajr", arabicName: "الفجر", time: "05:18", isNext: false),
        TVPrayerItem(id: "dhuhr", name: "Dhuhr", arabicName: "الظهر", time: "12:24", isNext: false),
        TVPrayerItem(id: "asr", name: "Asr", arabicName: "العصر", time: "15:46", isNext: true),
        TVPrayerItem(id: "maghrib", name: "Maghrib", arabicName: "المغرب", time: "18:19", isNext: false),
        TVPrayerItem(id: "isha", name: "Isha", arabicName: "العشاء", time: "19:42", isNext: false)
    ]

    private var nextPrayer: TVPrayerItem {
        prayers.first(where: { $0.isNext }) ?? prayers[0]
    }

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [NimatTVPalette.backgroundTop, NimatTVPalette.backgroundBottom],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()

            VStack(spacing: 44) {
                headerBar

                Spacer(minLength: 8)

                nextSalahHero

                prayerRow

                Spacer(minLength: 8)

                reflectionFooter
            }
            .padding(.horizontal, 88)
            .padding(.vertical, 60)
        }
        .onAppear {
            focusedPrayerID = nextPrayer.id
        }
    }

    // MARK: - Header & Live Clock

    private var headerBar: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 6) {
                Text("Nimat")
                    .font(.system(size: 40, weight: .semibold, design: .serif))
                    .foregroundStyle(NimatTVPalette.parchment)
                Text("Live with Islam · Learn · Worship · Inspire")
                    .font(.system(size: 20, weight: .regular, design: .rounded))
                    .foregroundStyle(NimatTVPalette.parchmentMuted)
            }

            Spacer()

            TimelineView(.periodic(from: .now, by: 1.0)) { context in
                VStack(alignment: .trailing, spacing: 4) {
                    Text(context.date, style: .time)
                        .font(.system(size: 56, weight: .light, design: .rounded).monospacedDigit())
                        .foregroundStyle(NimatTVPalette.parchment)
                    Text(context.date.formatted(date: .complete, time: .omitted))
                        .font(.system(size: 22, weight: .regular, design: .rounded))
                        .foregroundStyle(NimatTVPalette.parchmentMuted)
                }
            }
        }
    }

    // MARK: - Next Salah Hero

    private var nextSalahHero: some View {
        VStack(spacing: 12) {
            Text("NEXT SALAH")
                .font(.system(size: 20, weight: .semibold, design: .rounded))
                .tracking(3)
                .foregroundStyle(NimatTVPalette.emeraldAccent)

            HStack(spacing: 28) {
                Text(nextPrayer.name)
                    .font(.system(size: 76, weight: .medium, design: .serif))
                    .foregroundStyle(NimatTVPalette.parchment)

                Text(nextPrayer.arabicName)
                    .font(.system(size: 64, weight: .regular))
                    .foregroundStyle(NimatTVPalette.parchmentMuted)
                    .environment(\.layoutDirection, .rightToLeft)
            }

            Text(nextPrayer.time)
                .font(.system(size: 64, weight: .light, design: .rounded).monospacedDigit())
                .foregroundStyle(NimatTVPalette.emeraldAccent)
        }
        .padding(.vertical, 36)
        .padding(.horizontal, 72)
        .background(
            RoundedRectangle(cornerRadius: 28, style: .continuous)
                .fill(NimatTVPalette.surface.opacity(0.88))
                .overlay(
                    RoundedRectangle(cornerRadius: 28, style: .continuous)
                        .strokeBorder(NimatTVPalette.emeraldAccent.opacity(0.45), lineWidth: 2)
                )
        )
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Next prayer is \(nextPrayer.name) at \(nextPrayer.time)")
    }

    // MARK: - Focusable 5-Prayer Row

    private var prayerRow: some View {
        HStack(spacing: 24) {
            ForEach(prayers) { prayer in
                TVPrayerCard(
                    prayer: prayer,
                    isFocused: focusedPrayerID == prayer.id
                )
                .focused($focusedPrayerID, equals: prayer.id)
            }
        }
    }

    // MARK: - Quranic Reflection Footer

    private var reflectionFooter: some View {
        VStack(spacing: 12) {
            Divider()
                .background(NimatTVPalette.emeraldAccent.opacity(0.3))
                .padding(.bottom, 8)

            Text("أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ")
                .font(.system(size: 36, weight: .regular))
                .foregroundStyle(NimatTVPalette.parchment)
                .environment(\.layoutDirection, .rightToLeft)
                .multilineTextAlignment(.center)

            Text("“Unquestionably, by the remembrance of Allah hearts are assured.”")
                .font(.system(size: 24, weight: .regular, design: .serif))
                .italic()
                .foregroundStyle(NimatTVPalette.parchmentMuted)
                .multilineTextAlignment(.center)

            Text("Surah Ar-Ra'd 13:28")
                .font(.system(size: 18, weight: .medium, design: .rounded))
                .tracking(1.2)
                .foregroundStyle(NimatTVPalette.emeraldAccent)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Quranic reflection from Surah Ar-Ra'd chapter 13 verse 28: Unquestionably, by the remembrance of Allah hearts are assured.")
    }
}

// MARK: - Focusable Prayer Card

private struct TVPrayerCard: View {
    let prayer: TVPrayerItem
    let isFocused: Bool

    var body: some View {
        Button {
            // Focusable card for Siri Remote navigation.
        } label: {
            VStack(spacing: 10) {
                Text(prayer.arabicName)
                    .font(.system(size: 28, weight: .regular))
                    .foregroundStyle(prayer.isNext ? NimatTVPalette.emeraldAccent : NimatTVPalette.parchmentMuted)
                    .environment(\.layoutDirection, .rightToLeft)

                Text(prayer.name)
                    .font(.system(size: 28, weight: prayer.isNext ? .semibold : .regular, design: .serif))
                    .foregroundStyle(NimatTVPalette.parchment)

                Text(prayer.time)
                    .font(.system(size: 34, weight: .medium, design: .rounded).monospacedDigit())
                    .foregroundStyle(prayer.isNext ? NimatTVPalette.emeraldAccent : NimatTVPalette.parchment)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 28)
            .padding(.horizontal, 16)
            .background(
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(isFocused || prayer.isNext ? NimatTVPalette.surfaceElevated : NimatTVPalette.surface)
                    .overlay(
                        RoundedRectangle(cornerRadius: 20, style: .continuous)
                            .strokeBorder(
                                isFocused
                                    ? NimatTVPalette.parchment
                                    : (prayer.isNext ? NimatTVPalette.emeraldAccent.opacity(0.7) : Color.clear),
                                lineWidth: isFocused ? 3 : 2
                            )
                    )
            )
            .scaleEffect(isFocused ? 1.05 : 1.0)
            .animation(.easeOut(duration: 0.18), value: isFocused)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityLabel("\(prayer.name) at \(prayer.time)\(prayer.isNext ? ", next prayer" : "")")
    }
}

#Preview {
    TVDashboardView()
}
