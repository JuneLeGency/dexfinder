"""Optional non-repeated multidex corpus from existing Gradle AARs (no downloads)."""

import os
from pathlib import Path
import subprocess
import zipfile

modules = [
    "androidx.core/core/1.13.1",
    "androidx.appcompat/appcompat/1.7.0",
    "androidx.compose.material3/material3-android/1.5.0",
    "androidx.compose.foundation/foundation-android/1.9.1",
    "androidx.compose.ui/ui-android/1.9.1",
    "androidx.compose.runtime/runtime-android/1.9.1",
    "androidx.recyclerview/recyclerview/1.4.0",
    "androidx.fragment/fragment/1.8.9",
    "androidx.activity/activity/1.9.3",
    "androidx.constraintlayout/constraintlayout/2.2.1",
]
cache = Path.home() / ".gradle/caches/modules-2/files-2.1"
sdk = Path(os.environ.get("ANDROID_HOME", Path.home() / "Library/Android/sdk"))
out = Path("target/androidx")
out.mkdir(parents=True, exist_ok=True)
jars = []
for mod in modules:
    jar = out / (mod.split("/")[1] + ".jar")
    aar = next((cache / mod).glob("*/*.aar"), None)
    if not aar:
        raise FileNotFoundError(mod)
    with zipfile.ZipFile(aar) as z:
        jar.write_bytes(z.read("classes.jar"))
    jars.append(jar)
subprocess.run(
    [
        sdk / "build-tools/36.1.0/d8",
        "--release",
        "--min-api",
        "26",
        "--no-desugaring",
        "--output",
        "target/androidx.zip",
        *jars,
    ],
    check=True,
)
