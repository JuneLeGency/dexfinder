// The application only imports the link labels. Long-form copy stays in static HTML.
export const guides = {
  home: {
    slug: "",
    feature: "guide_index",
    title: [
      "Android 发布指南",
      "Android release guides",
      "Android リリースガイド",
    ],
  },
  align: {
    slug: "android-16kb-page-size",
    feature: "guide_16k",
    title: [
      "Android 16 KB 页面适配",
      "Android 16 KB page sizes",
      "Android の 16 KB ページ対応",
    ],
  },
  weight: {
    slug: "apk-size-optimization",
    feature: "guide_size",
    title: ["APK 瘦身与体积分析", "Reducing APK size", "APK サイズの削減"],
  },
  dex: {
    slug: "dex-64k-multidex",
    feature: "guide_64k",
    title: [
      "DEX 64K 超限与 Multidex",
      "The DEX 64K limit and multidex",
      "DEX の 64K 制限とマルチ DEX",
    ],
  },
};
export const guideKeys = Object.keys(guides);
export function guidePath(key, lang) {
  const { slug } = guides[key];
  return "/" + lang + "/guides/" + (slug ? slug + "/" : "");
}
export const guideImage = (key, lang) =>
  "/share-guide-" + key + "-" + lang + ".png";
export function guideFromPath(path) {
  const lang = path.split("/")[1];
  if (!["en", "ja", "zh"].includes(lang)) return;
  return guideKeys.find((key) => path === guidePath(key, lang));
}
export const teasers = {
  align: [
    "zipalign 通过了，为什么 SO 仍有问题？",
    "Why can a library fail after zipalign passes?",
    "zipalign に合格したのに SO に問題があるのはなぜ？",
  ],
  weight: [
    "找出让安装包变大的文件，算清优化收益。",
    "Find which files grew and measure the actual savings.",
    "容量を増やしたファイルと実際の削減量を調べます。",
  ],
  dex: [
    "分清方法引用和定义，定位超限的 DEX。",
    "Distinguish references from definitions and find the DEX at risk.",
    "参照数と定義数を区別し、上限に近い DEX を特定します。",
  ],
};
