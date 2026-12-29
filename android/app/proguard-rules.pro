# Nimat - Live with Islam ProGuard / R8 Keep Rules

# Preserve line numbers and source file names for Firebase Crashlytics stack traces
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Capacitor core & @CapacitorPlugin bridge classes (invoked via reflection)
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod public void *(com.getcapacitor.PluginCall);
}

# Nimat custom native plugins & receivers
-keep class com.ibdalabs.nimat.NimatWearBridgePlugin { *; }
-keep class com.ibdalabs.nimat.NimatAlertBridgePlugin { *; }
-keep class com.ibdalabs.nimat.NimatHealthBridgePlugin { *; }
-keep class com.ibdalabs.nimat.MasjidQuietRestoreReceiver { *; }
-keep class com.ibdalabs.nimat.PermissionsRationaleActivity { *; }

# AndroidX Health Connect client SDK
-keep class androidx.health.connect.client.** { *; }
-dontwarn androidx.health.connect.client.**

# Google Play Services Wearable & Auth
-keep class com.google.android.gms.wearable.** { *; }
-keep class com.google.android.gms.common.** { *; }

# Firebase Auth / Crashlytics / Messaging
-keep class com.google.firebase.** { *; }
-dontwarn com.google.firebase.**
