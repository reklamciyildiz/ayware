// swift-tools-version: 6.1
import PackageDescription

// DO NOT MODIFY THIS FILE - managed by Capacitor CLI commands
let package = Package(
    name: "CapApp-SPM",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "CapApp-SPM",
            targets: ["CapApp-SPM"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../node_modules/@capacitor/ios"),
        .package(name: "CapacitorCommunityTextToSpeech", path: "../../../../node_modules/.bun/@capacitor-community+text-to-speech@8.0.2+cd3b4ff926ffd1db/node_modules/@capacitor-community/text-to-speech"),
        .package(name: "CapacitorFirebaseAuthentication", path: "../../../../node_modules/.bun/@capacitor-firebase+authentication@8.7.0+f1b55be0a0e6e57a/node_modules/@capacitor-firebase/authentication", traits: ["Google"]),
        .package(name: "CapacitorApp", path: "../../../../node_modules/.bun/@capacitor+app@9.0.2+cd3b4ff926ffd1db/node_modules/@capacitor/app"),
        .package(name: "CapacitorBrowser", path: "../../../../node_modules/.bun/@capacitor+browser@9.0.2+cd3b4ff926ffd1db/node_modules/@capacitor/browser"),
        .package(name: "CapacitorLocalNotifications", path: "../../../../node_modules/.bun/@capacitor+local-notifications@9.0.0+cd3b4ff926ffd1db/node_modules/@capacitor/local-notifications"),
        .package(name: "CapgoCapacitorUpdater", path: "../../../../node_modules/.bun/@capgo+capacitor-updater@9.0.6+cd3b4ff926ffd1db/node_modules/@capgo/capacitor-updater"),
        .package(name: "CapgoNativePurchases", path: "../../../../node_modules/.bun/@capgo+native-purchases@9.0.0+cd3b4ff926ffd1db/node_modules/@capgo/native-purchases")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "CapacitorCommunityTextToSpeech", package: "CapacitorCommunityTextToSpeech"),
                .product(name: "CapacitorFirebaseAuthentication", package: "CapacitorFirebaseAuthentication"),
                .product(name: "CapacitorApp", package: "CapacitorApp"),
                .product(name: "CapacitorBrowser", package: "CapacitorBrowser"),
                .product(name: "CapacitorLocalNotifications", package: "CapacitorLocalNotifications"),
                .product(name: "CapgoCapacitorUpdater", package: "CapgoCapacitorUpdater"),
                .product(name: "CapgoNativePurchases", package: "CapgoNativePurchases")
            ]
        )
    ]
)
