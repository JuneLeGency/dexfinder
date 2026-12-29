export default {
  home: {
    title: "Android release troubleshooting guides",
    intro:
      "Start with the symptom in your release build. Reproduce it with our sample APK, then repeat the same checks on your own artifact.",
  },
  align: {
    title: "How to check Android 16 KB page size support",
    intro:
      "An APK can pass zipalign and still contain an incompatible library. Follow a real 4 KB and 16 KB comparison to decide whether to relink a library, change packaging or debug runtime behavior.",
    cases: [
      [
        "liblegacy.so",
        "ELF  ·  4 KiB",
        "ZIP  ·  786,432 B",
        "Relink this library. Its ZIP offset is divisible by 16,384, but all three LOAD segments have only 4 KiB alignment.",
      ],
      [
        "libmodern.so",
        "ELF  ·  16 KiB",
        "ZIP  ·  770,048 B",
        "Both alignment checks pass. Keep this result as a baseline and exercise the native feature on a device.",
      ],
      [
        "libdesktop.so",
        "ELF  ·  16 KiB",
        "ZIP  ·  Compressed",
        "The offset check does not apply. Compression conflicts with extractNativeLibs=false in the manifest. Fix the packaging configuration.",
      ],
    ],
    sections: [
      [
        "Find the APK that contains the library",
        "Get the release artifacts for the device you support. If you only have base.apk, look for an ABI split such as split_config.arm64_v8a.apk. A camera, media, maps or crash reporting SDK can ship native code even when your own code is entirely Kotlin.",
        "In the SO analyzer, filter by arm64-v8a or x86_64 and note each path and ABI. No .so files in one APK? Check feature modules and configuration splits before drawing conclusions about the whole app.",
      ],
      [
        "Check ZIP placement and ELF segments separately",
        "Run zipalign from Android SDK Build Tools on the APK you intend to ship. The -P 16 option checks 16 KiB boundaries for uncompressed shared libraries. The final 4 sets byte alignment for other uncompressed entries. The -c option only verifies the file.",
        { code: "zip" },
        "In the sample, liblegacy.so starts at byte 786,432, exactly 48 × 16,384. Put the sample in an empty working directory as app-release.apk and inspect that same library with llvm-objdump from the NDK.",
        { code: "elf" },
        "Read every LOAD line. All three show align 2**12, or 4,096 bytes. Each needs at least 2**14. Check that the file offset and virtual address also have the same remainder modulo the alignment. Moving a library inside a ZIP cannot change its ELF program headers.",
      ],
      [
        "Match the fix to the failing layer",
        "For an ELF failure, trace the library to the native build target or AAR that supplied it. Relink your own code with NDK r28 or later for 16 KB alignment by default. Ask the vendor for a compatible prebuilt SDK. Changing the app's NDK version leaves libraries already compiled into an AAR untouched.",
        "For a misaligned ZIP offset, package uncompressed libraries with AGP 8.5.1 or later. In a custom pipeline using apksigner, align before signing and verify the signed output with -c. Compressed libraries need extraction at install time. Check the merged manifest against the final archive.",
        "Publishing an AAB? Check its configuration with bundletool. PAGE_ALIGNMENT_16K means the bundle requests 16 KB ZIP alignment. Also inspect the actual ABI splits produced for your device, especially those carrying vendor libraries.",
        { code: "bundle" },
      ],
      [
        "Verify startup and native features on a device",
        "Replace SERIAL with the target device serial. A result of 16384 confirms a 16 KB kernel. A result of 4096 only covers the 4 KB case.",
        { code: "device" },
        "On both page sizes, test a fresh install, a cold start and the first use of native code. For a scanner, open the camera and decode a frame. If alignment passes but the app crashes, check mmap offsets and assumptions about a fixed 4096-byte page. Query sysconf(_SC_PAGESIZE) at runtime. Record device, ABI, build and first failing step.",
      ],
    ],
  },
  weight: {
    title: "How to reduce APK size and measure savings",
    intro:
      "Why does DEX lead after extraction while resources occupy more of the APK? Use an 874,886-byte example to rank files, check duplicates and measure what a change actually saves.",
    cases: [
      [
        "Packed",
        "Resources  ·  407,440 B",
        "DEX  ·  316,081 B",
        "Resources occupy 91,359 more bytes than DEX in the archive. Start with res/ and resources.arsc.",
      ],
      [
        "Uncompressed",
        "DEX  ·  669,144 B",
        "Resources  ·  495,797 B",
        "The order flips after extraction. DEX compresses better, so its extracted size alone is a poor predictor of APK savings.",
      ],
    ],
    sections: [
      [
        "Choose a comparable baseline",
        "Keep two release builds from the same channel with the same variant, ABI and language configuration. A universal APK contains multiple architectures. Comparing it with one device split will exaggerate the savings. For delivery estimates, run bundletool get-size total on APK sets for the same device spec, then check store metrics.",
        "Use apkanalyzer from the Android SDK to separate the file size from an estimated download. The download figure depends on the estimation method. Native extraction and system compilation can also change the installed footprint.",
        { code: "sizes" },
        "Our sample contains 433 files with 788,584 packed bytes. Headers, directories, signing data and alignment padding account for the remaining 86,302 bytes. The sum is 874,886 bytes. Adding only the file rows misses about 9.9%.",
      ],
      [
        "Trace growth from category to path",
        "Open the old and new APKs in separate tabs. Select packed bytes and subtract the old total from the new total for each category. A category can shrink as a percentage while growing in bytes. Click the largest increase and filter paths such as assets/models/. Export both JSON reports to compare just categories and abis.",
        "For native growth, check added ABIs, vendor SDKs and debug symbols. Preserve separate symbols for crash analysis. For res/ growth, inspect redundant density variants and large images. Check transparency and sharpness on target screens after replacement. For DEX growth, review dependency changes and broad keep rules.",
      ],
      [
        "Put a number on duplicated content",
        "Search for strings in the sample. The two entries assets/tutorial/strings.txt and assets/archive/strings-copy.txt each expand to 5,888 bytes but occupy only 60 bytes each in the APK. Consolidating one copy removes 60 payload bytes. Headers and padding may change when you rebuild.",
        "DexFinder groups nonempty candidates by size and CRC and compares SHA-256 digests of their contents. A skipped-files warning means the list is incomplete. Check path references, resource qualifiers and licensing before consolidating in the source project. Rebuild to preserve signing integrity.",
      ],
      [
        "Enable shrinking and verify the release",
        "Merge this release block into the app module's build.gradle.kts. Keep existing rules and confirm proguard-rules.pro exists. R8 analyzes reachable code and resource shrinking removes unused resources. Dynamic resource names, reflection and JNI sometimes need narrowly scoped keep rules.",
        { code: "optimize" },
        "Change one factor per build. Record both APK sizes, the largest path changes and regression results. A drop from 12 MiB to 10.5 MiB saves 1.5 ÷ 12 = 12.5%. Test cold start, deep links, images and on-demand features. Recheck 16 KB alignment before treating padding as removable overhead.",
      ],
    ],
  },
  dex: {
    title: "How to fix the DEX 64K method limit",
    intro:
      "If the build reports “Cannot fit requested classes in a single dex file”, identify which table filled up. Compare method IDs, definitions and call sites, then choose the right R8 and multidex settings for your minSdk.",
    cases: [
      [
        "Sample APK",
        "6,449 / 65,536",
        "4,155 definitions",
        "There are 18,580 call sites in classes.dex. Multiple calls can share a target. The table has room for 59,087 more method IDs.",
      ],
      [
        "Two-DEX example",
        "62,000 + 9,000",
        "Peak  ·  62,000",
        "A total of 71,000 fits across two files in this example. The first has 3,536 IDs left and the second has 56,536.",
      ],
    ],
    sections: [
      [
        "Identify the table in the error",
        "A DEX method index ranges from 0 to 65,535, giving 65,536 slots per file. The method_ids table includes app code, dependencies and referenced Android framework methods. Definitions only count methods declared in that file. Many call sites can point at one entry.",
        "Read the exact build error. For field references, inspect Field IDs per DEX. A main-dex list error calls for checking startup classes and primary DEX rules. If the failed build produced no APK, start with the last successful build of the same variant.",
      ],
      [
        "Measure each DEX separately",
        "Open the sample in the DEX counter and check classes.dex. List the files with the SDK's apkanalyzer, then pass each filename separately to --files.",
        { code: "refs" },
        "The sample returns 6,449 references for classes.dex. Switch to call search and look up requestLocationUpdates. Distinct signatures identify overloads. Multiple calls to one signature share one method ID in that file. The same target can also appear in another DEX, so adding tables double-counts some methods.",
      ],
      [
        "Find what changed before splitting",
        "Compare peak usage, file count and the top packages by definitions across two successful builds of the same variant. Load the matching mapping.txt to restore names. A large package is a useful lead, but its definition count cannot predict how many IDs removal would save.",
        "Review the releaseRuntimeClasspath dependency tree. Remove unused SDKs, overlapping functionality and overly broad -keep rules. Measure again with R8 enabled for release. A debug build without shrinking may still need multidex.",
      ],
      [
        "Configure multidex for the minimum API",
        "With minSdk 21 or higher, ART loads multiple DEX files natively and Android build tools enable multidex by default. You normally do not need the AndroidX multidex library. If the failure persists, verify the affected variant and its effective minSdk.",
        "When supporting API 20 or lower and splitting is still necessary, merge these settings into the app module's build.gradle.kts.",
        { code: "multi" },
        "Without a custom Application, set androidx.multidex.MultiDexApplication in the manifest. Otherwise extend it or, if you cannot change the base class, add this method to your existing Application and import android.content.Context. Use one initialization path.",
        { code: "startup" },
        "If an older device throws NoClassDefFoundError on cold start, look for reflection or JNI loading classes before multidex installation finishes. Keep only essential startup classes with multiDexKeepProguard. On the minimum API, test a fresh install, process restart and deep link launch. Check the final per-file counts again.",
      ],
    ],
  },
};
