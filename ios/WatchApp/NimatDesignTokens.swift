// AUTO-GENERATED from src/data/themes.ts by scripts/generate-design-tokens.ts.
// Do NOT edit manually. Run `npm run tokens:generate` after updating src/data/themes.ts.

import SwiftUI

struct NimatThemeTokens: Sendable {
    let id: String
    let label: String
    let isDark: Bool
    let canvas: Color
    let surface: Color
    let subtle: Color
    let ink: Color
    let body: Color
    let muted: Color
    let accent: Color
    let accentInk: Color
    let gold: Color
    let border: Color
    let glow: Color
}

enum NimatDesignTokens {
    static let defaultThemeId = "mushaf"

    static let mushaf = NimatThemeTokens(
        id: "mushaf",
        label: "Mushaf Cream",
        isDark: false,
        canvas: Color(red: 0.9686, green: 0.9373, blue: 0.8588),
        surface: Color(red: 0.9882, green: 0.9725, blue: 0.9294),
        subtle: Color(red: 0.9255, green: 0.8824, blue: 0.7725),
        ink: Color(red: 0.1059, green: 0.0980, blue: 0.0784),
        body: Color(red: 0.1843, green: 0.1686, blue: 0.1333),
        muted: Color(red: 0.3647, green: 0.3373, blue: 0.2824),
        accent: Color(red: 0.0706, green: 0.3569, blue: 0.2627),
        accentInk: Color(red: 0.9804, green: 0.9608, blue: 0.9098),
        gold: Color(red: 0.5882, green: 0.4078, blue: 0.1059),
        border: Color(red: 0.5882, green: 0.4078, blue: 0.1059, opacity: 0.36),
        glow: Color(red: 0.5882, green: 0.4078, blue: 0.1059, opacity: 0.09)
    )

    static let light = NimatThemeTokens(
        id: "light",
        label: "Parchment",
        isDark: false,
        canvas: Color(red: 0.9804, green: 0.9686, blue: 0.9490),
        surface: Color(red: 1.0000, green: 1.0000, blue: 1.0000),
        subtle: Color(red: 0.9490, green: 0.9255, blue: 0.8824),
        ink: Color(red: 0.0941, green: 0.1333, blue: 0.1137),
        body: Color(red: 0.1725, green: 0.2275, blue: 0.2000),
        muted: Color(red: 0.3216, green: 0.3804, blue: 0.3529),
        accent: Color(red: 0.0588, green: 0.3608, blue: 0.2706),
        accentInk: Color(red: 0.9804, green: 0.9686, blue: 0.9490),
        gold: Color(red: 0.6196, green: 0.4510, blue: 0.1569),
        border: Color(red: 0.6196, green: 0.4510, blue: 0.1569, opacity: 0.36),
        glow: Color(red: 0.6196, green: 0.4510, blue: 0.1569, opacity: 0.09)
    )

    static let sepia = NimatThemeTokens(
        id: "sepia",
        label: "Sepia",
        isDark: false,
        canvas: Color(red: 0.9529, green: 0.9176, blue: 0.8392),
        surface: Color(red: 0.9843, green: 0.9647, blue: 0.9137),
        subtle: Color(red: 0.9098, green: 0.8627, blue: 0.7608),
        ink: Color(red: 0.1529, green: 0.1176, blue: 0.0784),
        body: Color(red: 0.2431, green: 0.1922, blue: 0.1333),
        muted: Color(red: 0.4235, green: 0.3529, blue: 0.2745),
        accent: Color(red: 0.0941, green: 0.3412, blue: 0.2588),
        accentInk: Color(red: 0.9804, green: 0.9608, blue: 0.9098),
        gold: Color(red: 0.5569, green: 0.3804, blue: 0.1176),
        border: Color(red: 0.5569, green: 0.3804, blue: 0.1176, opacity: 0.42),
        glow: Color(red: 0.5569, green: 0.3804, blue: 0.1176, opacity: 0.10)
    )

    static let sage = NimatThemeTokens(
        id: "sage",
        label: "Calm Sage",
        isDark: false,
        canvas: Color(red: 0.9176, green: 0.9490, blue: 0.9255),
        surface: Color(red: 0.9647, green: 0.9804, blue: 0.9686),
        subtle: Color(red: 0.8627, green: 0.9137, blue: 0.8745),
        ink: Color(red: 0.0784, green: 0.1373, blue: 0.1059),
        body: Color(red: 0.1451, green: 0.2314, blue: 0.1882),
        muted: Color(red: 0.2902, green: 0.3882, blue: 0.3373),
        accent: Color(red: 0.0549, green: 0.3529, blue: 0.2588),
        accentInk: Color(red: 0.9569, green: 0.9804, blue: 0.9647),
        gold: Color(red: 0.5490, green: 0.4000, blue: 0.1294),
        border: Color(red: 0.0549, green: 0.3529, blue: 0.2588, opacity: 0.30),
        glow: Color(red: 0.0549, green: 0.3529, blue: 0.2588, opacity: 0.08)
    )

    static let elder = NimatThemeTokens(
        id: "elder",
        label: "Elder Comfort",
        isDark: false,
        canvas: Color(red: 0.9843, green: 0.9725, blue: 0.9333),
        surface: Color(red: 1.0000, green: 1.0000, blue: 1.0000),
        subtle: Color(red: 0.9294, green: 0.9020, blue: 0.8314),
        ink: Color(red: 0.0510, green: 0.0706, blue: 0.0588),
        body: Color(red: 0.1020, green: 0.1333, blue: 0.1176),
        muted: Color(red: 0.2196, green: 0.2667, blue: 0.2392),
        accent: Color(red: 0.0353, green: 0.2902, blue: 0.2118),
        accentInk: Color(red: 1.0000, green: 1.0000, blue: 1.0000),
        gold: Color(red: 0.4902, green: 0.3216, blue: 0.0588),
        border: Color(red: 0.0510, green: 0.0706, blue: 0.0588, opacity: 0.34),
        glow: Color(red: 0.4902, green: 0.3216, blue: 0.0588, opacity: 0.07)
    )

    static let kids = NimatThemeTokens(
        id: "kids",
        label: "Young Learners",
        isDark: false,
        canvas: Color(red: 0.9490, green: 0.9725, blue: 0.9529),
        surface: Color(red: 1.0000, green: 1.0000, blue: 1.0000),
        subtle: Color(red: 0.8863, green: 0.9373, blue: 0.9020),
        ink: Color(red: 0.0863, green: 0.1686, blue: 0.1333),
        body: Color(red: 0.1451, green: 0.2588, blue: 0.2118),
        muted: Color(red: 0.2824, green: 0.4078, blue: 0.3569),
        accent: Color(red: 0.0431, green: 0.4471, blue: 0.3490),
        accentInk: Color(red: 1.0000, green: 1.0000, blue: 1.0000),
        gold: Color(red: 0.7608, green: 0.4627, blue: 0.0706),
        border: Color(red: 0.7608, green: 0.4627, blue: 0.0706, opacity: 0.34),
        glow: Color(red: 0.0431, green: 0.4471, blue: 0.3490, opacity: 0.09)
    )

    static let dark = NimatThemeTokens(
        id: "dark",
        label: "Night Sanctuary",
        isDark: true,
        canvas: Color(red: 0.0431, green: 0.0706, blue: 0.0627),
        surface: Color(red: 0.0745, green: 0.1176, blue: 0.1020),
        subtle: Color(red: 0.1020, green: 0.1569, blue: 0.1373),
        ink: Color(red: 0.9529, green: 0.9373, blue: 0.9020),
        body: Color(red: 0.8627, green: 0.8431, blue: 0.8000),
        muted: Color(red: 0.6549, green: 0.7059, blue: 0.6824),
        accent: Color(red: 0.1843, green: 0.6510, blue: 0.4902),
        accentInk: Color(red: 0.0314, green: 0.0706, blue: 0.0588),
        gold: Color(red: 0.8392, green: 0.6824, blue: 0.3686),
        border: Color(red: 0.8392, green: 0.6824, blue: 0.3686, opacity: 0.38),
        glow: Color(red: 0.1843, green: 0.6510, blue: 0.4902, opacity: 0.12)
    )

    static let oled = NimatThemeTokens(
        id: "oled",
        label: "OLED Black",
        isDark: true,
        canvas: Color(red: 0.0000, green: 0.0000, blue: 0.0000),
        surface: Color(red: 0.0392, green: 0.0549, blue: 0.0510),
        subtle: Color(red: 0.0745, green: 0.0980, blue: 0.0902),
        ink: Color(red: 0.9333, green: 0.9176, blue: 0.8784),
        body: Color(red: 0.8392, green: 0.8196, blue: 0.7765),
        muted: Color(red: 0.5961, green: 0.6471, blue: 0.6235),
        accent: Color(red: 0.2039, green: 0.7020, blue: 0.5333),
        accentInk: Color(red: 0.0118, green: 0.0392, blue: 0.0314),
        gold: Color(red: 0.8745, green: 0.7216, blue: 0.4078),
        border: Color(red: 0.8745, green: 0.7216, blue: 0.4078, opacity: 0.40),
        glow: Color(red: 0.1843, green: 0.6510, blue: 0.4902, opacity: 0.12)
    )

    static let allThemes: [NimatThemeTokens] = [
        .mushaf,
        .light,
        .sepia,
        .sage,
        .elder,
        .kids,
        .dark,
        .oled,
    ]

    static func byId(_ id: String?) -> NimatThemeTokens {
        guard let id, let match = allThemes.first(where: { $0.id == id }) else {
            return .mushaf
        }
        return match
    }
}
