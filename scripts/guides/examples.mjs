export const snippets = {
  zip: "zipalign -c -P 16 -v 4 app-release.apk",
  elf: "unzip -p app-release.apk lib/arm64-v8a/liblegacy.so > legacy-check.so\nllvm-objdump -p legacy-check.so | grep LOAD",
  device: "adb -s SERIAL shell getconf PAGE_SIZE",
  bundle: "bundletool dump config --bundle=app-release.aab | grep alignment",
  sizes:
    "apkanalyzer apk file-size app-release.apk\napkanalyzer apk download-size app-release.apk",
  optimize: `android {
    buildTypes {
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
}`,
  refs: "apkanalyzer dex list app-release.apk\napkanalyzer dex references --files classes.dex app-release.apk",
  multi: `android {
    defaultConfig {
        multiDexEnabled = true
    }
}
dependencies {
    implementation("androidx.multidex:multidex:2.0.1")
}`,
  startup: `override fun attachBaseContext(base: Context) {
    super.attachBaseContext(base)
    androidx.multidex.MultiDex.install(this)
}`,
};
const base = "https://developer.android.com/";
const docs = {
  pages: ["guide/practices/page-sizes", "16 KB"],
  zip: ["tools/zipalign", "zipalign"],
  bundle: ["tools/bundletool", "bundletool"],
  sizes: ["topic/performance/reduce-apk-size", "APK"],
  optimize: [
    "topic/performance/app-optimization/enable-app-optimization",
    "R8",
  ],
  analyze: ["tools/apkanalyzer", "apkanalyzer"],
  multi: ["build/multidex", "Multidex"],
};
export const references = (key) =>
  ({
    align: ["pages", "zip", "bundle"],
    weight: ["sizes", "optimize", "analyze", "bundle"],
    dex: ["multi", "analyze", "optimize"],
  })[key].map((k) => [base + docs[k][0], docs[k][1]]);
export const companions = {
  align: ["so", "info"],
  weight: ["so", "dex"],
  dex: ["find", "weight"],
};
