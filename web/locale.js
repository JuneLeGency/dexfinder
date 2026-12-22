// One row per message. Keep the three translations together for review.
export const languages = ["zh", "en", "ja"];
export const tags = { zh: "zh-CN", en: "en", ja: "ja" };
export const words = {
  title: [
    "DexFinder · APK 离线分析与 DEX 调用链查询",
    "DexFinder · Offline APK Analyzer & DEX Call Explorer",
    "DexFinder · APK のオフライン解析と DEX 呼び出し検索",
  ],
  description: [
    "在浏览器本地查找 APK 中的方法、字段与字符串，按参数定位重载，追踪调用方，用 R8 或 ProGuard mapping 还原名称。无需上传文件。",
    "Find method calls, fields and strings in Android APKs. Match overloads by parameter, trace callers and restore names with R8 or ProGuard mappings. Files stay in your browser.",
    "ブラウザ内で APK のメソッド、フィールド、文字列を検索。引数でオーバーロードを絞り込み、呼び出し元を追跡。R8・ProGuard の名前も復元できます。",
  ],
  language: ["语言", "Language", "言語"],
  theme: ["切换明暗主题", "Toggle theme", "テーマを切り替え"],
  help: ["使用指南", "Guide", "使い方"],
  tools: ["更多工具", "More tools", "関連ツール"],
  close: ["关闭", "Close", "閉じる"],
  caching: ["正在缓存", "Caching", "保存中"],
  ready: ["离线就绪", "Offline ready", "オフライン可"],
  uncached: ["未缓存", "Not cached", "未保存"],
  local: ["本地处理", "Local only", "端末内で処理"],
  lead: ["APK ", "Explore ", "APK を"],
  accent: ["离线分析", "APK files", "オフライン"],
  tail: ["工作台", " offline", "で解析"],
  promise: [
    "查方法、字段与字符串，追踪调用链，用 R8 映射还原名称。",
    "Search methods, fields and strings. Trace callers and restore R8 names.",
    "メソッド・フィールド・文字列を検索。呼び出し元を追跡し、R8 の名前を復元。",
  ],
  terminal: [
    "在命令行或 CI 中使用",
    "Use the CLI or integrate with CI",
    "CLI や CI で使う",
  ],
  terminalHint: [
    "macOS 和 Linux 可用 Homebrew 安装。将 app.apk 换成你的文件路径，--query 指定目标，--trace 逐层查看调用方，--depth 限制追踪深度。",
    "Install with Homebrew on macOS or Linux. Replace app.apk with your path. Use --query for the target, --trace for callers and --depth to limit the levels.",
    "macOS と Linux は Homebrew でインストールできます。app.apk をファイルのパスに置き換え、--query で検索対象、--trace で呼び出し元、--depth で深さを指定します。",
  ],
  releases: [
    "下载 CLI 和查看版本说明",
    "Download the CLI and read release notes",
    "CLI のダウンロードとリリースノート",
  ],
  intro: [
    "想知道谁调用了定位 API？拖入 APK，按方法名或参数签名查找调用方。也能检索字段和字符串、还原混淆名、对比两个版本。",
    "Which method requests your location? Trace callers by name or signature, search fields and strings, restore R8 names and compare APK versions.",
    "位置情報を要求するのはどのメソッド？ 名前や引数で呼び出し元を追跡。フィールドや文字列の検索、難読化した名前の復元、バージョン比較もできます。",
  ],
  try: ["试用示例", "Try the demo", "デモを試す"],
  examples: ["查询示例", "Search examples", "検索例"],
  import: ["导入文件", "Open a file", "ファイルを開く"],
  drop: [
    "拖入 APK 或点击选择",
    "Drop an APK or browse",
    "APK をドロップ、または選択",
  ],
  dropHint: [
    "支持 APK、DEX、JAR、AAR、ZIP · 最大 512 MiB",
    "APK, DEX, JAR, AAR or ZIP · Up to 512 MiB",
    "APK・DEX・JAR・AAR・ZIP · 最大 512 MiB",
  ],
  choose: ["选择文件", "Choose file", "ファイルを選択"],
  change: ["更换文件", "Replace file", "ファイルを変更"],
  mapping: ["Mapping 文件", "R8 / ProGuard mapping", "難読化マッピング"],
  optional: ["可选", "Optional", "任意"],
  mapHint: [
    "用同一版本的 mapping.txt 还原名称",
    "Restore names with mapping.txt from this build",
    "同じビルドの mapping.txt で名前を復元",
  ],
  flags: ["隐藏 API 列表", "Hidden API list", "非公開 API 一覧"],
  flagHint: [
    "用 hiddenapi-flags.csv 标记受限引用",
    "Flag restricted calls with hiddenapi-flags.csv",
    "hiddenapi-flags.csv で制限対象を表示",
  ],
  removeMapping: ["移除 Mapping", "Remove mapping", "マッピングを削除"],
  removeFlags: ["移除 CSV", "Remove CSV", "CSV を削除"],
  private: [
    "文件不上传，不执行 APK，可断网分析",
    "No file uploads or APK execution. Works offline.",
    "アップロードも APK の実行も不要。オフライン対応。",
  ],
  cancel: ["取消", "Cancel", "キャンセル"],
  start: ["开始分析", "Analyze file", "解析を開始"],
  busy: ["正在分析…", "Analyzing…", "解析中…"],
  searchTitle: [
    "从一个问题开始",
    "Start with a question",
    "調べたいことから始める",
  ],
  examplesHint: [
    "没有 APK 也能试。选择一条查询，用内置样例查看结果和调用链。",
    "No APK needed. Pick a query to see real results and callers in the sample app.",
    "APK がなくても試せます。検索例を選ぶと、サンプルアプリの結果と呼び出し元を表示します。",
  ],
  methodQ: [
    "哪些方法请求了定位？",
    "What requests location updates?",
    "位置情報を要求するのは？",
  ],
  methodD: [
    "输入方法名，找到 3 个重载。点开任意一项，查看谁调用了它。",
    "A method name matches three overloads here. Open one to see who calls it.",
    "名前で検索すると 3 種類のオーバーロードが見つかります。選択して呼び出し元を確認します。",
  ],
  javaQ: [
    "怎样只查一个重载？",
    "How do I match one overload?",
    "特定の引数だけに絞るには？",
  ],
  javaD: [
    "用 类名#方法名(参数类型)。按声明顺序写全限定类型，逗号分隔，不写参数名。",
    "Use Class#method(types). List fully qualified parameter types in order, separated by commas. Omit variable names.",
    "クラス#メソッド(型) の形で、完全修飾した型を宣言順にカンマで区切ります。変数名は不要です。",
  ],
  dexQ: [
    "已有 DEX 签名怎么查？",
    "Can I paste a DEX signature?",
    "DEX シグネチャで検索するには？",
  ],
  dexD: [
    "精确匹配区分大小写。J 表示 long，F 表示 float，末尾 V 表示返回 void。",
    "Paste an exact, case-sensitive descriptor. J is long, F is float and the final V means void.",
    "大文字と小文字を区別して完全一致で検索します。J は long、F は float、末尾の V は void です。",
  ],
  callerQ: [
    "这个方法内部调用了什么？",
    "What does this method call?",
    "このメソッドが呼び出すものは？",
  ],
  callerD: [
    "选择“按调用者查找”，列出这个方法引用的目标。次数和调用链仍按全包统计。",
    "Search by caller to list its outgoing references. Counts and call trees cover the whole APK.",
    "呼び出し元を指定して参照先を一覧にします。回数とツリーは APK 全体の値です。",
  ],
  fieldQ: [
    "哪里读取了系统版本？",
    "Where is the Android version read?",
    "OS バージョンを参照する箇所は？",
  ],
  fieldD: [
    "将范围切到字段，搜索 SDK_INT，查看引用该字段的方法。",
    "Choose Fields and look for SDK_INT to find methods that reference it.",
    "フィールドに絞り、SDK_INT を参照するメソッドを確認します。",
  ],
  stringQ: [
    "代码里哪里用到了这个类名？",
    "Where is this class name used as text?",
    "クラス名を文字列として使う箇所は？",
  ],
  stringD: [
    "先查代码字符串。若没有结果，再查完整字符串表，它也包含注解等非指令内容。",
    "Search code strings first. The full string table also includes annotations and other non-code entries.",
    "まずコード内の文字列を検索します。文字列テーブルには注釈などコード以外の項目も含まれます。",
  ],
  runDemo: ["运行示例", "Run example", "例を実行"],
  useQuery: ["应用查询", "Use query", "検索に使う"],
  share: ["分享示例", "Share demo", "デモを共有"],
  shareOk: [
    "已复制公开示例链接，不含本地数据",
    "Demo link copied. No local data included.",
    "デモのリンクをコピーしました。ローカルデータは含まれません。",
  ],
  demoHint: [
    "正在查看示例 APK。试试切换重载、展开调用方或更改追踪深度。",
    "This is the sample APK. Switch overloads, expand callers or change the trace depth.",
    "サンプル APK を表示中です。オーバーロードの切り替えや呼び出し元の展開、深さの変更を試せます。",
  ],
  reset: ["重新导入", "New file", "別のファイル"],
  manifest: ["应用信息", "App details", "アプリ情報"],
  verify: ["CLI 核验", "Verify with CLI", "CLI で照合"],
  compare: ["版本对比", "Compare APKs", "バージョン比較"],
  export: ["导出 JSON", "Export JSON", "JSON 出力"],
  query: ["检索引用", "Search references", "参照を検索"],
  placeholder: [
    "输入方法名、类名#方法名(参数)、字符串或 DEX 签名",
    "Method, Class#method(types), string or DEX signature",
    "メソッド名、クラス#メソッド(型)、文字列、DEX シグネチャ",
  ],
  scope: ["查询范围", "Search scope", "検索範囲"],
  all: ["全部引用", "All references", "すべての参照"],
  method: ["方法", "Methods", "メソッド"],
  field: ["字段", "Fields", "フィールド"],
  string: ["代码字符串", "Code strings", "コード内の文字列"],
  table: ["完整字符串表", "Full string table", "文字列テーブル"],
  caller: ["按调用者查找", "By caller", "呼び出し元で検索"],
  hidden: ["受限 API", "Restricted APIs", "制限対象 API"],
  times: ["引用次数", "Uses", "参照回数"],
  results: ["{0} 项结果", "Results · {0}", "{0} 件"],
  prev: ["上一页", "Previous", "前へ"],
  next: ["下一页", "Next", "次へ"],
  back: ["列表", "List", "一覧"],
  tree: ["调用链", "Call tree", "呼び出し元"],
  dex: ["DEX 签名", "DEX", "DEX 表記"],
  java: ["Java 名称", "Java", "Java 表記"],
  depth: ["深度", "Depth", "深さ"],
  permission: ["声明权限", "Declared permissions", "宣言された権限"],
  activity: ["入口 Activity", "Launcher activity", "起動 Activity"],
  none: ["无", "None", "なし"],
  version: ["版本", "Version", "バージョン"],
  noManifest: [
    "没有可读取的 AndroidManifest.xml",
    "No readable AndroidManifest.xml",
    "AndroidManifest.xml を読み取れません。",
  ],
  files: ["DEX 文件", "DEX files", "DEX ファイル"],
  classes: ["定义类", "Classes", "クラス"],
  types: ["引用类型", "Types", "参照型"],
  methods: ["方法引用", "Methods", "メソッド"],
  fields: ["字段引用", "Fields", "フィールド"],
  strings: ["代码字符串", "Strings", "文字列"],
  mapped: [
    "Mapping 匹配 {0} 个类型",
    "Mapped types · {0}",
    "マッピング一致 {0} 型",
  ],
  flagged: ["已加载 API 列表", "API list loaded", "API 一覧を読み込み済み"],
  noMap: [
    "Mapping 没有匹配任何类型，请检查构建版本",
    "No types matched. Check the mapping build.",
    "一致する型がありません。ビルドを確認してください。",
  ],
  searching: ["检索中…", "Searching…", "検索中…"],
  tracing: ["正在追踪…", "Tracing…", "追跡中…"],
  noFlags: [
    "请重新导入并添加 hiddenapi-flags.csv。",
    "Reopen the file with hiddenapi-flags.csv.",
    "hiddenapi-flags.csv を追加して開き直してください。",
  ],
  empty: [
    "没有找到匹配项。试试缩短关键字，或将范围切到全部引用。",
    "No matches. Try a shorter term or choose All references.",
    "該当なし。キーワードを短くするか、すべての参照を選んでください。",
  ],
  emptyString: ["（空字符串）", "(empty string)", "（空文字列）"],
  copy: ["复制原文", "Copy original", "原文をコピー"],
  copied: ["已复制", "Copied", "コピーしました"],
  manual: [
    "请选中文字手动复制",
    "Select the text and copy it manually",
    "テキストを選択してコピーしてください",
  ],
  save: ["导出调用链", "Export tree", "ツリーを出力"],
  cycle: ["循环调用", "Cycle", "循環呼び出し"],
  limit: ["已达深度上限", "Depth limit", "深さの上限"],
  truncated: [
    "已达到 500 个节点的显示上限，请降低深度。",
    "Tree limited to 500 nodes. Reduce the depth.",
    "500 ノードまで表示しています。深さを減らしてください。",
  ],
  unused: [
    "字符串表中存在，未发现代码直接引用。",
    "In the string table with no direct code references.",
    "文字列テーブルに存在しますが、直接の参照はありません。",
  ],
  loadingVm: [
    "正在通过 unkernel 启动本地 Linux，运行 ARM64 版 Go CLI。关闭窗口可取消。",
    "Starting the ARM64 Go CLI on local Linux via unkernel. Close to cancel.",
    "unkernel で Linux を起動し、ARM64 版 Go CLI を実行します。閉じると中止します。",
  ],
  vmLimit: [
    "CLI 模式的文件合计不能超过 128 MiB",
    "CLI files must total 128 MiB or less",
    "CLI 入力の合計は 128 MiB 以下です",
  ],
  vmTimeout: [
    "CLI 运行超时，请尝试较小的文件。",
    "CLI timed out. Try a smaller file.",
    "時間切れです。小さいファイルでお試しください。",
  ],
  vmFailed: [
    "无法启动 CLI。请检查离线缓存和浏览器的 JSPI 支持。",
    "CLI unavailable. Check the offline cache and browser JSPI support.",
    "CLI を実行できません。オフラインキャッシュと JSPI 対応を確認してください。",
  ],
  raw: ["原始引用", "Raw references", "元の参照"],
  noDiff: [
    "未发现引用差异。",
    "No reference changes.",
    "参照の変更はありません。",
  ],
  verified: [
    "核验通过，四项统计与 Rust 一致。",
    "Verified. All four totals match Rust.",
    "照合完了。4 項目とも Rust と一致しています。",
  ],
  different: [
    "统计存在差异，请检查输入和指令类型。",
    "Totals differ. Check the input and instruction types.",
    "集計が異なります。入力と命令の種類を確認してください。",
  ],
  offline: ["无网络", "Network disabled", "通信なし"],
  invalid: [
    "文件类型不匹配，请检查扩展名",
    "Check the file extension and input type.",
    "拡張子とファイルの種類を確認してください。",
  ],
  size: [
    "文件为空或超过大小限制",
    "File is empty or too large.",
    "空のファイル、またはサイズ超過です。",
  ],
  missing: [
    "示例尚未缓存，请联网重试",
    "Sample not cached. Reconnect and retry.",
    "サンプルが未保存です。オンラインで再試行してください。",
  ],
  failed: ["分析失败", "Analysis failed", "解析できませんでした"],
  badInput: [
    "请检查 APK 或 DEX 是否完整，压缩包中需要有 classes*.dex。",
    "Check the APK or DEX. Archives must contain classes*.dex.",
    "APK または DEX を確認してください。アーカイブには classes*.dex が必要です。",
  ],
  badMap: [
    "请选择对应构建的 ProGuard / R8 mapping.txt。",
    "Choose the ProGuard / R8 mapping.txt for this build.",
    "ビルドに対応する ProGuard / R8 の mapping.txt を選択してください。",
  ],
  badFlags: [
    "请选择有效的 hiddenapi-flags.csv。",
    "Choose a valid hiddenapi-flags.csv.",
    "正しい hiddenapi-flags.csv を選択してください。",
  ],
  large: [
    "解压后最多 128 个 DEX，合计 256 MiB。",
    "Limit of 128 DEX files and 256 MiB uncompressed.",
    "展開後は DEX 128 個、合計 256 MiB までです。",
  ],
  largeExport: [
    "请将导出范围缩小到 25,000 项以内。",
    "Narrow the export to 25,000 matches or fewer.",
    "25,000 件以下に絞ってください。",
  ],
  crashed: [
    "分析线程已停止，请检查浏览器内存和离线缓存",
    "Worker stopped. Check browser memory and the offline cache.",
    "処理が停止しました。メモリとキャッシュを確認してください。",
  ],
  license: ["开源许可", "Licenses", "ライセンス"],
  components: ["组件与来源", "Components and sources", "構成と出典"],
  source: ["源码与构建", "Source and build", "ソースとビルド"],
  guide1: [
    "选择 APK 或原始 DEX。JAR、AAR 和 ZIP 需要包含 classes*.dex。最多 128 个 DEX，解压后合计 256 MiB。手机可处理的大小取决于可用内存。",
    "Open an APK or raw DEX. JAR, AAR and ZIP archives need classes*.dex. Up to 128 DEX files and 256 MiB uncompressed. Mobile limits depend on memory.",
    "APK または DEX を選択します。JAR・AAR・ZIP には classes*.dex が必要です。展開後は DEX 128 個、合計 256 MiB まで。端末のメモリにも依存します。",
  ],
  guide2: [
    "可同时拖入同一构建的 R8 或 ProGuard mapping.txt 还原名称。加入 hiddenapi-flags.csv 可标记直接引用的受限 API。辅助文件各不超过 128 MiB。",
    "Add mapping.txt from the same R8 or ProGuard build to restore names. Add hiddenapi-flags.csv to flag direct restricted API references. Each optional file is limited to 128 MiB.",
    "同じビルドの R8・ProGuard の mapping.txt で名前を復元できます。hiddenapi-flags.csv で制限対象 API の直接参照を表示します。各補助ファイルは 128 MiB までです。",
  ],
  guide3: [
    "点选结果，向下展开调用方。偏移量是方法内首次引用的指令位置，以 16 位为单位。最多 500 个节点、12 层。导出 JSON 保存当前检索结果和直接调用方。",
    "Select a result and expand its callers. Offsets mark the first reference in 16-bit code units within a method. Trace up to 12 levels and 500 nodes. Export JSON for current matches and direct callers.",
    "結果を選び呼び出し元を展開します。オフセットはメソッド内で最初に参照する命令の位置（16 ビット単位）です。最大 12 階層、500 ノード。JSON に検索結果と直接の呼び出し元を出力します。",
  ],
  guide4: [
    "核验统计或选择旧版 APK 对比新增、删除和次数变化。两项都需要 JSPI，通过 unkernel 在本地运行 Go CLI，使用未还原的名称。静态分析无法证明代码实际执行。",
    "Verify totals or select an older APK to compare added, removed and changed references. Both use raw names and run the Go CLI locally via unkernel with JSPI. Static references do not prove runtime execution.",
    "集計を照合したり、旧 APK を選んで参照の追加・削除・回数の変化を比較できます。JSPI と unkernel を使い端末内で Go CLI を実行し、元の名前で比較します。静的な参照は実行の証明にはなりません。",
  ],
  guide5: [
    "显示“离线就绪”后可断网重新打开。缓存只含程序与公开样例。关闭标签页或重新导入会释放本次分析数据。",
    "After Offline ready appears, reopen the site without a connection. Only the app and public sample are cached. Close the tab or choose New file to clear the analysis.",
    "「オフライン可」の表示後は通信なしで再度開けます。保存対象はアプリと公開サンプルのみ。タブを閉じるか別のファイルに切り替えると解析データを破棄します。",
  ],
  learn: [
    "如何分析自己的 APK",
    "How to analyze your APK",
    "自分の APK を解析する手順",
  ],
  step1: ["选择文件", "Choose files", "ファイルの選択"],
  step2: ["还原混淆名", "Restore names", "名前の復元"],
  step3: ["追踪与导出", "Trace and export", "追跡と出力"],
  step4: ["核验和版本对比", "Verify and compare", "照合と比較"],
  step5: ["离线使用", "Work offline", "オフラインで使う"],
  market: [
    "查看市场版本与平板适配线索",
    "Check store versions and tablet signals",
    "ストアのバージョンとタブレット対応を確認",
  ],
  related: [
    "用 LetVR 工具继续处理",
    "Continue with LetVR tools",
    "LetVR の関連ツール",
  ],
  relatedHint: [
    "在新标签页打开，不会带走文件、搜索词或分析结果。",
    "Opens in a new tab. Files, searches and results stay here.",
    "新しいタブで開きます。ファイル、検索語、結果は引き継ぎません。",
  ],
  json: ["JSON 格式化", "JSON formatter", "JSON 整形"],
  jsonD: [
    "展开和检查导出的报告",
    "Inspect an exported report",
    "出力したレポートを確認",
  ],
  diff: ["文本对比", "Text diff", "テキスト差分"],
  diffD: [
    "对照两份调用链或配置",
    "Compare call trees or configs",
    "呼び出しツリーや設定を比較",
  ],
  regex: ["正则测试", "Regex tester", "正規表現テスト"],
  regexD: [
    "验证日志中的匹配规则",
    "Test patterns against logs",
    "ログの検索パターンを検証",
  ],
  base64: ["Base64 编解码", "Base64 converter", "Base64 変換"],
  base64D: ["转换字符串常量", "Convert string constants", "文字列定数を変換"],
  letvr: ["LetVR 工具箱", "LetVR Tools", "LetVR ツール集"],
  imgc: [
    "ConvertPixel 图片工具",
    "ConvertPixel Image Tools",
    "ConvertPixel 画像ツール",
  ],
  ainews: ["AI 工具目录", "AI tool directory", "AI ツール一覧"],
  vr: ["WebXR 交互指南", "WebXR field guide", "WebXR ガイド"],
  privacy: ["隐私与统计", "Privacy & analytics", "プライバシーと統計"],
  privacyText: [
    "分析在本机完成。在线时向 LetVR 发送页面语言、粗略来源、操作类型、成败、耗时区间和工具跳转。服务端汇总国家、设备与浏览器类别，事件保留 30 天。不发送文件、文件名、包名、搜索词、结果或完整网址。仅本页使用随机编号，无跟踪 Cookie。",
    "Analysis stays on this device. When online, LetVR receives language, broad source, action type, outcome, time bucket and tool handoffs. Country, device and browser categories are aggregated. Events expire after 30 days. No files, names, package IDs, queries, results or full URLs are sent. IDs last one page only. No tracking cookies.",
    "解析は端末内で行います。オンライン時に言語、流入元の分類、操作種別、成否、時間帯区分、ツールへの遷移を LetVR に送信します。国・端末・ブラウザの分類を集計し、イベントは 30 日で削除します。ファイル、ファイル名、パッケージ名、検索語、結果、完全な URL は送信しません。識別子はページ内のみで、追跡 Cookie は使用しません。",
  ],
  allow: [
    "允许匿名使用统计",
    "Allow anonymous usage analytics",
    "匿名の利用統計を許可",
  ],
  exclude: [
    "排除本设备的自测",
    "Exclude my test activity",
    "この端末でのテストを除外",
  ],
  erase: [
    "删除本页记录并停用",
    "Erase this page’s events and disable",
    "このページの記録を削除して停止",
  ],
  off: [
    "统计已停用或被浏览器隐私设置排除。",
    "Disabled or excluded by browser privacy settings.",
    "統計は無効、またはブラウザの設定で除外されています。",
  ],
  on: [
    "匿名统计已启用，尊重 DNT 和 GPC。",
    "Anonymous analytics enabled. DNT and GPC are respected.",
    "匿名統計は有効です。DNT と GPC を尊重します。",
  ],
  deleted: [
    "已删除本页记录并停用。",
    "Events erased. Analytics disabled.",
    "記録を削除し、統計を停止しました。",
  ],
  retry: [
    "已停用，未能确认删除，请联网重试。",
    "Disabled. Reconnect and retry deletion.",
    "停止しました。オンラインで削除を再試行してください。",
  ],
};
export function message(lang, key, ...values) {
  const value = words[key]?.[languages.indexOf(lang)];
  if (!value) throw Error("Missing translation " + lang + " " + key);
  return value.replace(/\{(\d+)\}/g, (_, i) => values[i]);
}
export const examples = [
  ["method", "method", "requestLocationUpdates"],
  [
    "java",
    "method",
    "android.location.LocationManager#requestLocationUpdates(java.lang.String,long,float,android.location.LocationListener)",
  ],
  [
    "dex",
    "method",
    "Landroid/location/LocationManager;->requestLocationUpdates(Ljava/lang/String;JFLandroid/location/LocationListener;)V",
  ],
  ["caller", "caller", "TestEntry#runAllTests"],
  ["field", "field", "SDK_INT"],
  ["string", "string", "android.app.ActivityThread"],
];
export const tools = {
  json: ["letvr", "json-formatter/", "braces"],
  diff: ["letvr", "text-diff/", "columns-2"],
  regex: ["letvr", "regex-tester/", "regex"],
  base64: ["letvr", "base64/", "binary"],
  letvr: ["letvr"],
  imgc: ["imgc.letvr"],
  ainews: ["ainews.letvr"],
  vr: ["vr.letvr"],
};
export function toolUrl(id, lang) {
  const [host, path = ""] = tools[id];
  const prefix =
    lang === "zh" ? "zh/" : lang === "ja" && id === "imgc" ? "ja/" : "";
  return (
    "https://" +
    host +
    ".com/" +
    prefix +
    path +
    "?utm_source=dexfinder&utm_medium=referral&utm_campaign=developer_tools"
  );
}
