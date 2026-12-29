import { layoutWords } from "./layout-copy.js";
// Static entry pages and the live in-memory workspace use the same route registry.
export const views = {
  find: { slug: "", icon: "scan-search", feature: "analyze" },
  info: { slug: "apk-info", icon: "package-open", feature: "apk_info" },
  sign: {
    slug: "apk-signature",
    icon: "badge-check",
    feature: "apk_signature",
  },
  hash: { slug: "apk-hash", icon: "fingerprint", feature: "apk_hash" },
  dex: { slug: "dex-count", icon: "chart-column", feature: "dex_count" },
  so: {
    slug: "so-analyzer",
    icon: "boxes",
    feature: "so_analysis",
    layout: true,
  },
  align: {
    slug: "16kb-check",
    icon: "panels-top-left",
    feature: "page_16k",
    layout: true,
  },
  weight: {
    slug: "apk-size",
    icon: "chart-pie",
    feature: "apk_size",
    layout: true,
  },
};
export const pathFor = (id, lang) =>
  "/" + lang + "/" + (views[id].slug ? views[id].slug + "/" : "");
export const viewFromPath = (path) =>
  Object.keys(views).find((id) => views[id].slug === path.split("/")[2]) ||
  "find";
export const preview = (id, lang) =>
  "/share-" + (id === "find" ? "" : id + "-") + lang + ".png";
export const toolWords = {
  ...layoutWords,
  infoPreview: [
    "包名、版本、SDK、权限和原生库架构",
    "Package ID, version, SDK levels, permissions and native ABIs",
    "パッケージ名・バージョン・権限・ABI",
  ],
  signPreview: [
    "证书指纹 · SHA-1 / SHA-256 / MD5",
    "Compare SHA-1, SHA-256 and MD5 certificate fingerprints",
    "証明書の SHA-1・SHA-256・MD5 を照合",
  ],
  hashPreview: [
    "一次计算 MD5、SHA-1 和 SHA-256",
    "MD5, SHA-1 and SHA-256 in a single local pass",
    "MD5・SHA-1・SHA-256 をまとめて計算",
  ],
  dexPreview: [
    "方法 ID、定义方法和每个 DEX 的 64K 占用",
    "Definitions, references and the 64K limit per DEX",
    "定義数・参照数・DEX ごとの 64K 使用率",
  ],

  cancelled: ["已取消计算", "Calculation cancelled", "計算を中止しました"],
  compareCert: [
    "与另一个 APK 比较证书",
    "Compare with another APK",
    "別の APK と証明書を比較",
  ],
  sameCert: [
    "签名证书集合相同",
    "Same signing certificate set",
    "署名証明書の組み合わせは同じです",
  ],
  changedCert: [
    "签名证书集合不同",
    "Different signing certificate sets",
    "署名証明書の組み合わせが異なります",
  ],
  uncertain: [
    "无法完整读取两包的证书，未判定是否相同。",
    "Could not read both certificate sets completely. No comparison verdict.",
    "両方の証明書を読み取れないため比較できません。",
  ],
  compareHint: [
    "按证书 SHA-256 集合比较，不能据此判断能否覆盖安装。",
    "Checks the set of SHA-256 fingerprints, not update compatibility.",
    "証明書の SHA-256 の集合を照合します。更新インストールの可否は判定しません。",
  ],
  infoTip: [
    "先核对包名和构建编号，再切到签名查询确认分发证书。",
    "Check the package and build number, then inspect its signing certificate.",
    "パッケージ名とビルド番号を確認し、署名証明書と照合します。",
  ],
  hashTip: [
    "可直接粘贴 32、40 或 64 位十六进制摘要。自动识别算法，忽略大小写和冒号。",
    "Paste 32, 40 or 64 hex digits. The algorithm is detected automatically. Case and colons are ignored.",
    "16 進数の 32・40・64 桁を自動判別。大文字小文字、コロンは無視します。",
  ],
  signTip: [
    "登记应用时请用证书指纹。核对下载包是否一致时，请切换到文件哈希。",
    "Register the certificate fingerprint with your provider. Use File hashes to check a download.",
    "アプリ登録には証明書の指紋を使います。ダウンロードの照合にはファイルハッシュを使います。",
  ],
  dexTip: [
    "可添加 mapping.txt 查看原始类名。",
    "Add mapping.txt to see original classes.",
    "mapping.txt でクラス名を復元できます。",
  ],
  idTotal: ["方法 ID 总和", "Method IDs (sum)", "メソッド ID 合計"],
  navTitle: ["APK 工具", "APK tools", "APK ツール"],
  findTab: ["调用查询", "Call explorer", "参照検索"],
  infoTab: ["APK 信息", "APK info", "APK 情報"],
  signTab: ["签名查询", "Signing certs", "署名証明書"],
  hashTab: ["文件哈希", "File hashes", "ハッシュ"],
  dexTab: ["DEX 统计", "DEX counts", "DEX 集計"],
  switchHint: [
    "选择一次文件，即可切换上方全部工具。",
    "Choose a file once and switch tools above.",
    "ファイルを一度選択すると、上のツールを切り替えられます。",
  ],
  infoTitle: [
    "APK 信息查看器 · 包名、版本、权限与 ABI | DexFinder",
    "APK Info Viewer · Package, Version, Permissions & ABI | DexFinder",
    "APK 情報ビューア · パッケージ名・バージョン・権限 | DexFinder",
  ],
  infoHeadline: ["查看 APK 信息", "Inspect an APK", "APK 情報を確認"],
  infoIntro: [
    "查包名、版本号、最低 Android 版本、启动入口、权限和原生库架构。无需安装应用，文件只在本机读取。",
    "Read the package ID, version, minimum Android version, launcher, permissions and native ABIs in your browser. No installation or upload.",
    "パッケージ名、バージョン、最小 SDK、起動先、権限、ABI を端末内で確認。インストールやアップロードは不要です。",
  ],
  infoQ: [
    "怎么确认拿到的是哪个版本？",
    "Which build did I receive?",
    "ビルドを見分けるには？",
  ],
  infoA: [
    "同时核对包名、面向用户的 versionName 和构建编号 versionCode。安装包名称可以修改，文件名不作为判断依据。",
    "Compare the package ID, user-facing versionName and numeric versionCode. A renamed file can still contain the same build.",
    "ファイル名ではなく、パッケージ名、表示用の versionName、ビルド番号の versionCode を照合します。",
  ],
  infoQ2: [
    "能看出设备是否兼容吗？",
    "Will it run on my device?",
    "この端末で動作しますか？",
  ],
  infoA2: [
    "minSdk 是声明的最低 API 级别。ABI 来自 lib/ 下的原生库。分包可能不含全部库，清单和 ABI 只能用于初步判断。",
    "minSdk is the declared minimum API level. ABIs come from native libraries under lib/. Splits may omit libraries. These are initial checks, not a runtime test.",
    "minSdk は宣言された最低 API レベルです。ABI は lib/ 内のライブラリから集計します。分割 APK では一部が省略されるため、動作の保証はできません。",
  ],
  signTitle: [
    "APK 签名查询 · 证书 MD5、SHA-1、SHA-256 指纹 | DexFinder",
    "APK Signing Certificate · SHA-1, SHA-256 & MD5 Fingerprints | DexFinder",
    "APK 署名確認 · 証明書の SHA-1・SHA-256・MD5 指紋 | DexFinder",
  ],
  signHeadline: ["APK 签名查询", "APK signing certificates", "APK 署名を確認"],
  signIntro: [
    "提取 APK 中签名证书的 SHA-1、SHA-256 与 MD5，查看签名方案、主体和有效期。可粘贴平台登记值核对，无需密钥或口令。",
    "Read SHA-1, SHA-256 and MD5 certificate fingerprints, signer names, validity dates and signing schemes. Compare a registered fingerprint locally. No keystore needed.",
    "APK から署名証明書の SHA-1・SHA-256・MD5、発行先、有効期間、署名方式を取得し、登録済みの値と比較します。秘密鍵は不要です。",
  ],
  signQ: [
    "配置 Google 登录或 App Links 要复制哪个值？",
    "Which fingerprint do I need?",
    "どの指紋を登録しますか？",
  ],
  signA: [
    "按平台要求复制证书指纹。Google 登录常用证书 SHA-1，App Links 使用证书 SHA-256。启用 Play 应用签名时，请核对实际分发包的证书，上传证书可能不同。",
    "Use the certificate fingerprint your provider requests. Google sign-in often needs SHA-1. App Links uses SHA-256. With Play App Signing, check the distributed build because the upload certificate may differ.",
    "Google ログインには通常、証明書の SHA-1、App Links には SHA-256 を使います。Play アプリ署名ではアップロード用の証明書と異なる場合があります。配布版で確認してください。",
  ],
  signQ2: [
    "读取证书等于验签通过吗？",
    "Does this verify the APK?",
    "署名を検証していますか？",
  ],
  signA2: [
    "这里只读取 V1、V2、V3、V3.1 签名者证书。同一证书按指纹合并。没有执行完整性验签，也不判断发布者身份。完整验证请使用 Android SDK 的 apksigner verify --verbose --print-certs app.apk。",
    "This reads V1, V2, V3 and V3.1 signer certificates, grouping identical certificates. It does not authenticate the publisher or verify APK integrity. For verification, use the Android SDK command apksigner verify --verbose --print-certs app.apk.",
    "V1・V2・V3・V3.1 の署名者証明書を抽出し、同じ証明書をまとめます。配布元の認証や完全性の検証は行いません。検証には Android SDK の apksigner verify --verbose --print-certs app.apk を使ってください。",
  ],
  hashTitle: [
    "APK 文件哈希计算与校验 · MD5、SHA-1、SHA-256 | DexFinder",
    "APK Hash Calculator · Check MD5, SHA-1 and SHA-256 | DexFinder",
    "APK ファイルの MD5・SHA-1・SHA-256 計算と照合 | DexFinder",
  ],
  hashHeadline: [
    "APK 文件哈希校验",
    "Check APK file hashes",
    "APK ハッシュを照合",
  ],
  hashIntro: [
    "一次计算整个 APK 的 SHA-256、SHA-1 和 MD5。粘贴发布方提供的摘要核对下载文件，全程在浏览器内分块处理。",
    "Compute SHA-256, SHA-1 and MD5 of the entire APK in one streaming pass. Paste the publisher’s checksum to compare it locally.",
    "APK 全体の SHA-256・SHA-1・MD5 を一度の読み込みで計算。配布元のチェックサムを貼り付けて端末内で照合できます。",
  ],
  hashQ: [
    "文件哈希与证书指纹有什么区别？",
    "File hash or certificate fingerprint?",
    "ファイルと証明書の違いは？",
  ],
  hashA: [
    "这里计算文件全部字节，重新打包后通常会变化。证书指纹只对签名证书计算，同一个证书可用于多个版本。平台要求应用签名时请切到签名查询。",
    "This hashes every byte of the file. Repackaging generally changes the result. Certificate fingerprints identify a certificate used across builds. Use Signing certs for platform registration.",
    "ここではファイル全体を計算します。再パッケージで値は通常変わります。証明書の指紋は複数のバージョンで共通の場合があり、アプリ登録には署名証明書を使います。",
  ],
  hashQ2: [
    "怎样核对下载的 APK？",
    "How do I check a download?",
    "ダウンロードを照合するには？",
  ],
  hashA2: [
    "优先使用可信来源公布的 SHA-256。输入框接受大小写、空格和冒号。MD5 和 SHA-1 仅用于兼容旧系统。结果一致也不能单独证明文件安全。",
    "Prefer SHA-256 from a trusted source. The comparison ignores case, spaces and colons. MD5 and SHA-1 are for legacy use. A match alone does not prove a file is safe.",
    "信頼できる配布元が公開した SHA-256 を優先してください。大文字小文字、空白、コロンは無視します。MD5 と SHA-1 は互換用で、一致だけで安全性は判断できません。",
  ],
  dexTitle: [
    "DEX 方法数统计 · MultiDex、定义方法与 64K 占用 | DexFinder",
    "DEX Method Counter · MultiDex, Defined Methods & 64K Limit | DexFinder",
    "DEX メソッド数 · MultiDex・定義数・64K 上限 | DexFinder",
  ],
  dexHeadline: ["DEX 方法数统计", "Count DEX methods", "DEX メソッド数を集計"],
  dexIntro: [
    "按 DEX 查看方法 ID、定义方法、类和字段数量。找出最接近 64K 上限的文件，再按包名或类定位贡献来源。",
    "See method IDs, definitions, classes and fields per DEX. Find the file closest to 64K and explore the packages and classes contributing the most definitions.",
    "DEX ごとにメソッド ID、定義数、クラス、フィールドを集計。64K 上限に近いファイルや定義数が多いパッケージを確認できます。",
  ],
  dexQ: [
    "方法 ID、定义方法和调用目标为什么不同？",
    "Why do the counts differ?",
    "数値が異なるのはなぜですか？",
  ],
  dexA: [
    "方法 ID 表包含本文件定义和引用的外部方法。定义方法包括没有代码体的抽象和 native 方法。调用目标只统计扫描到的不同目标签名，同一目标可有多个调用点。",
    "Method IDs include local definitions and external references. Definitions include abstract and native methods without code. The explorer counts distinct targets of recognized calls. A target may have many call sites.",
    "ID 表は定義と外部参照を含みます。定義数にはコードを持たない抽象メソッドや native メソッドも含みます。参照検索では呼び出し先を重複排除して集計します。",
  ],
  dexQ2: [
    "多个 DEX 加起来超过 65,536 就超限了吗？",
    "Does 64K apply to the whole APK?",
    "64K は APK 全体の上限ですか？",
  ],
  dexA2: [
    "上限按每个 DEX 的方法 ID 表单独判断。跨 DEX 相加可能重复，剩余表项也不等于还能新增的业务方法数。",
    "The limit applies to each DEX method ID table. The sum can contain duplicates. Free IDs are not a budget for new source methods.",
    "上限は DEX ごとのメソッド ID 表に適用されます。合計には重複が含まれ、空き ID は追加できる実装数とは異なります。",
  ],
  detailsGuide: ["使用说明", "How it works", "使い方"],
  viewReport: ["查看结果", "View results", "結果を表示"],
  activeFile: ["已在本地打开", "Open locally", "端末で開いています"],
  loadingTool: ["正在读取…", "Reading…", "読み込み中…"],
  again: ["重新计算", "Recalculate", "再計算"],
  copyValue: ["复制", "Copy", "コピー"],
  copyPair: [
    "复制包名和指纹",
    "Copy package and fingerprint",
    "パッケージ名と指紋をコピー",
  ],
  copyAll: ["复制全部", "Copy all", "すべてコピー"],
  matchTitle: [
    "粘贴期望值进行比对",
    "Compare an expected value",
    "照合する値を貼り付け",
  ],
  expected: [
    "输入 MD5、SHA-1 或 SHA-256",
    "Enter MD5, SHA-1 or SHA-256",
    "MD5・SHA-1・SHA-256 を入力",
  ],
  match: ["一致", "Match", "一致"],
  mismatch: ["不一致", "Mismatch", "不一致"],
  invalidDigest: [
    "需要 32、40 或 64 位十六进制值",
    "Use 32, 40 or 64 hexadecimal characters",
    "16 進数で 32、40、64 文字を入力",
  ],
  digestStyle: ["显示格式", "Display format", "表示形式"],
  colon: ["冒号分隔", "Colon-separated", "コロン区切り"],
  upper: ["大写", "Uppercase", "大文字"],
  lower: ["小写", "Lowercase", "小文字"],
  fileBytes: [
    "文件摘要 · 全部字节",
    "File digests · all bytes",
    "ファイル全体のハッシュ",
  ],
  certBytes: [
    "证书指纹 · X.509 DER",
    "Certificate fingerprints · X.509 DER",
    "証明書の指紋 · X.509 DER",
  ],
  unverified: [
    "已读取证书，未验证 APK 签名或文件完整性。",
    "Certificates read. APK signature and integrity have not been verified.",
    "証明書を取得しました。APK の署名や完全性は検証していません。",
  ],
  unsigned: [
    "未发现支持的签名者证书。",
    "No supported signer certificate found.",
    "対応する署名者証明書が見つかりません。",
  ],
  partial: [
    "签名数据损坏或不受支持",
    "Malformed or unsupported signing data",
    "署名データが破損または未対応",
  ],
  signer: ["签名者证书", "Signer certificate", "署名者証明書"],
  subject: ["主体", "Subject", "発行先"],
  issuer: ["签发者", "Issuer", "発行者"],
  serial: ["序列号", "Serial number", "シリアル番号"],
  validity: ["有效期", "Validity", "有効期間"],
  package: ["包名", "Package ID", "パッケージ名"],
  label: ["应用名称", "App label", "アプリ名"],
  fileSize: ["文件大小", "File size", "ファイルサイズ"],
  abi: ["原生库架构", "Native ABIs", "ネイティブ ABI"],
  noAbi: [
    "未发现 lib/ 目录下的 SO",
    "No .so libraries under lib/",
    "lib/ に .so なし",
  ],
  unavailable: [
    "未声明或无法读取",
    "Not declared or unavailable",
    "未指定または取得不可",
  ],
  componentList: ["组件声明", "Components", "コンポーネント"],
  splitName: ["分包名称", "Split name", "分割名"],
  countDex: ["DEX 数量", "DEX files", "DEX 数"],
  defined: ["定义方法", "Defined methods", "定義数"],
  coded: ["有代码体", "With code", "コードあり"],
  free: ["剩余 ID", "Free IDs", "空き ID"],
  calls: ["调用点", "Call sites", "呼び出し箇所"],
  peak: ["最高占用", "Peak usage", "最大使用率"],
  classTop: ["类 · 前 30", "Top 30 classes", "上位 30 クラス"],
  packageTop: ["包 · 前 30", "Top 30 packages", "上位 30 パッケージ"],
  findCalls: ["查调用方", "Find callers", "呼び出し元"],
  defaultPkg: ["默认包", "Default package", "デフォルト"],
  embedded: [
    "另有 {0} 个内嵌 DEX，不计入根目录统计。",
    "{0} embedded DEX files excluded from root totals.",
    "ルート集計から除外した埋め込み DEX は {0} 件です。",
  ],
  noDex: [
    "没有可统计的根目录 DEX，可继续查看包信息、签名或摘要。",
    "No root DEX. App details, certificates and hashes are still available.",
    "ルートに DEX がありません。アプリ情報・証明書・ハッシュは確認できます。",
  ],
  noArchive: [
    "此文件没有可读取的 APK 结构。仍可计算文件摘要。",
    "No readable APK structure. File hashes are still available.",
    "APK 構造を取得できません。ファイルのハッシュは計算できます。",
  ],
  hashLink: [
    "其他文件或文本？使用 LetVR 哈希工具",
    "Other files or text? Use LetVR Hash",
    "他のファイルやテキストは LetVR ハッシュへ",
  ],
  appLinks: [
    "复制 App Links 配置",
    "Copy App Links JSON",
    "App Links JSON をコピー",
  ],
  linkCaution: [
    "请先确认这是实际分发版本使用的证书。",
    "Confirm this certificate is used in the distributed build.",
    "実際の配布版の証明書か確認してください。",
  ],
};
