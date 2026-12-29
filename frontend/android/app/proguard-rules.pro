# ── Kabutar ProGuard / R8 Rules ──────────────────────────────────────────────

# Preserve line numbers in crash reports (Crashlytics / Play Console)
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# ── Capacitor / Cordova ───────────────────────────────────────────────────────
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-dontwarn com.getcapacitor.**

# ── Firebase ──────────────────────────────────────────────────────────────────
-keep class com.google.firebase.auth.FirebaseAuth { *; }
-keep class com.google.firebase.auth.FirebaseAuthSettings { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**

# ── Gson / JSON (used by Capacitor plugins internally) ────────────────────────
-keepattributes Signature
-keepattributes *Annotation*
-dontwarn sun.misc.**
-keep class com.google.gson.** { *; }
-keep class * implements com.google.gson.TypeAdapter
-keep class * implements com.google.gson.TypeAdapterFactory
-keep class * implements com.google.gson.JsonSerializer
-keep class * implements com.google.gson.JsonDeserializer

# ── OkHttp ────────────────────────────────────────────────────────────────────
-dontwarn okhttp3.**
-dontwarn okio.**
-keep class okhttp3.** { *; }
-keep interface okhttp3.** { *; }

# ── WebView JS bridge ─────────────────────────────────────────────────────────
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# ── App classes ───────────────────────────────────────────────────────────────
-keep class in.kabutar.app.** { *; }

# ── Capacitor plugins (called from JavaScript by class/method name) ─────────
-keep class io.capawesome.capacitorjs.plugins.** { *; }
-keep class com.codetrixstudio.capacitor.GoogleAuth.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
# Firebase and Google Play services ship their own R8 rules (consumer rules), so
# they are no longer kept whole here; keeping them whole blocked obfuscation.

# ── Optional sign-in providers we don't ship ─────────────────────────────────
# @capacitor-firebase/authentication references Facebook Login (and some other
# providers) that the app doesn't include. Kabutar signs in with phone and Google
# only, so those code paths never run.
-dontwarn com.facebook.**
-dontwarn kotlin.coroutines.jvm.internal.SpillingKt
