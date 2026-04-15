# Retrofit
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.invoicescanner.model.** { *; }
-keepclassmembers,allowshrinking,allowobfuscation interface * {
    @retrofit2.http.* <methods>;
}
