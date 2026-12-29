# DexFinder 离线工作台和 Rust CLI

打开 [dexfinder.letvr.com](https://dexfinder.letvr.com/) 后点击「试用示例」，可查看三个 `requestLocationUpdates` 重载及各自调用链。也可以一次选中 APK、对应版本的 mapping.txt 和可选的 hiddenapi-flags.csv。显示「分析可离线」后可以断网检索。需要离线核验或对比时，先在使用指南中点击「缓存 CLI」，等待「离线就绪」。

## Android 发布指南

[目录](https://dexfinder.letvr.com/zh/guides/)与 16 KB 适配、APK 瘦身、DEX 64K 三篇实测指南都有中英日静态 HTML。修改 `scripts/guides/` 下的正文、代码和资料链接，标题与地址在 `web/guides.js`。更新卡片文案后运行 `node scripts/share-cards.mjs --guides`。示例数字对应 `testdata/native-demo.apk`，构建后 `node scripts/usage-test.mjs` 会用 Wasm 复核。

站内指南在新标签页打开，保留原有 APK 会话。正文按 25%、50%、75%、90% 记录主动滚动深度，工具点击、试用示例、复制代码和原始资料跳转分别计数。滚动深度不等于读完，工具点击也不代表完成分析。仅使用预定义事件键，测试数据走本地模拟或 QA 通道。

发布后运行 `node scripts/guide-index.mjs` 逐一核对正式域名的正文、分享图及站点地图。加 `--submit` 只把新增或变更的指南网址提交给 IndexNow。根目录 `indexnow.txt` 是协议要求公开的站点校验文件。成功记录保存在本地 `target/indexnow-guides.json`，请避免在新环境对未变更的内容重复推送。

## APK 工具

同一标签页内切换工具、语言或使用浏览器后退键，复用已选择的 File 对象，不将本地数据写到 URL。重新导入或刷新会话时释放数据。长按另开标签页时需要重新选择文件。调用查询和七个工具入口均提供中英日静态页面、canonical、hreflang、独立预览图、WebApplication 结构化数据与 sitemap。

| 工具 | 实现及边界 |
|---|---|
| [APK 信息](https://dexfinder.letvr.com/zh/apk-info/) | 解析 AndroidManifest.xml，读取默认配置下的资源名称、版本、SDK、权限、入口、组件数量和 lib/ 的 ABI。资源表读取上限 32 MiB。只预览可解析、最多 1 MiB 的 PNG、WebP、JPEG 图标，XML 自适应图标仅显示引用。 |
| [签名查询](https://dexfinder.letvr.com/zh/apk-signature/) | V1 按 CMS 签名者标识寻找证书，V2/V3/V3.1 取每个签名者的首张证书。按证书 SHA-256 去重，不把 CA 链或来源戳当应用签名者。可比较另一包的签名证书集合，不作完整性、可信发布者、轮换历史或覆盖安装结论。完整验证请使用 [apksigner](https://developer.android.com/tools/apksigner)。 |
| [文件摘要](https://dexfinder.letvr.com/zh/apk-hash/) | 独立 Worker 每次读 2 MiB，三种摘要共用一次流式读取。支持取消、重算和本地比较，无需 DEX 和签名。优先对照可信来源的 SHA-256，旧算法用于兼容。 |
| [DEX 方法数](https://dexfinder.letvr.com/zh/dex-count/) | 复用调用索引。逐文件统计方法 ID、字段 ID、类、定义方法、带代码体的方法、支持的 invoke 调用点与 64K 余量。只汇总标准根 DEX，内嵌项另计。按类和包名列出前 30 名，支持 R8 原名。表项总和包含重复，调用检索显示的不同目标数是另一种口径。 |
| [SO 库分析](https://dexfinder.letvr.com/zh/so-analyzer/) | 按架构筛选，核对 ELF32/64、SONAME、DT_NEEDED 和各 LOAD 段。动态加载的依赖可能缺失。 |
| [16 KB 页面检查](https://dexfinder.letvr.com/zh/16kb-check/) | 对 arm64-v8a 和 x86_64 分别检查 LOAD 段对齐和未压缩库的 ZIP 数据起点。压缩库检查清单的 extractNativeLibs 冲突。缺库、非目标架构、异常 ELF 均不判为通过。按 [Android 指南](https://developer.android.com/guide/practices/page-sizes) 另测所有分包及 16 KB 环境中的运行表现。 |
| [APK 体积](https://dexfinder.letvr.com/zh/apk-size/) | 按包内或解压字节排序。包内总计另列 ZIP 和签名等开销。非空文件按大小与 CRC 分组，以解压流 SHA-256 确认重复，读取预算 128 MiB，跳过项有提示。 |

三个入口共用一次按需执行的 Wasm `Package.layout()`。上限为 10 万项、2048 个 SO、8 MiB 路径。压缩库最多读取前 16 MiB，累计 128 MiB。动态依赖表超出预算时保留可核实的段信息。报告以 entries 下标关联库和重复组，筛选仅改变显示，不影响导出范围。

### 测试与数据

- `testdata/native-demo.apk` 仅用于静态演示。以 test.apk 为基础，加入内容相同的两个文本文件和四份仅含 `int dexfinder_square(int n){return n*n;}` 的 NDK r28c 动态库，用 zipalign -P 16 对齐后以演示密钥签名。arm64 包括 4 KB 和 16 KB 两种链接设置，armeabi-v7a 用于非目标架构对照。x86_64 故意使用压缩存储，与清单配置冲突。
- 构建站点后，配置 `LLVM_READOBJ` 指向共享 NDK 的 llvm-readobj，执行 `python3 scripts/verify-layout.py`，可追加本地 APK 路径。脚本用 Python zipfile、SDK zipalign 和 LLVM 程序头独立核对 Wasm。独立开发工具箱的 `indie_16k` 链接只在用户导入文件且完成目标架构检查后计入目标。

- `testdata/demo-signed.apk` 由公开测试工程样本加专用演示证书得到。其余三个签名样本只包含测试清单和签名数据，用于没有 DEX 的 V1、V2 和多签名场景。V1 用旧 API 范围测试，不是面向当前设备的发行包。签名私钥不属于构建或发布内容。
- `npm run build` 后运行 `node scripts/verify-apk.mjs`，在本机使用 Android SDK Build Tools 36.1.0 的 apksigner、aapt2 和 Node 摘要核对 Wasm。可指定自有 APK 路径列表。修改环境变量 ANDROID_HOME、BUILD_TOOLS 可使用已安装的兼容版本。
- 新增工具复用站群单页统计。按固定工具键查看直接打开、切换、读取、比较、复制与导出。来自 GitHub 或分享的访问仍保留既有来源标记。工具箱哈希页到签名页使用 hash_cert，反向使用 dex_hash。两站之间没有文件或摘要传递，用户需自行选择文件。
- 在站内切换会保留文件。选择示例替换分析输入。请勿在公开演示中放置生产密钥、内部应用或真实用户数据。

## 推广、语言和使用统计

- 主页按浏览器语言与访客的选择切换，支持 [中文](https://dexfinder.letvr.com/zh/)、[英文](https://dexfinder.letvr.com/en/)和[日文](https://dexfinder.letvr.com/ja/)。明确指定的路径优先于本机偏好。切换语言保留当前文件和搜索。编辑 `web/locale.js` 后执行 `node scripts/share-cards.mjs` 可重新生成各语言分享图。
- 宣传时可以直接使用[调用链演示](https://dexfinder.letvr.com/zh/?demo=method&from=share)。公开示例参数 `demo` 只接受 method、java、dex、caller、field、string。链接不携带自定义查询、结果或文件信息。
- 旧 GitHub Pages 用固定站点跳转，识别旧语言偏好和 `?lang=zh`。在 LetVR 私有看板选择 DexFinder 后查看使用趋势、来源、成功操作、无匹配和工具间跳转。来源中区分 GitHub Pages、GitHub 仓库和分享链接。浏览器自动打开的演示不计成用户手动分析。
- `web/usage.js` 使用 LetVR v4 的单页随机编号和固定功能名，不发送文件、路径、包名、签名、输入文本、完整网址或错误原文。在线时默认启用，离线不补传，支持 DNT、GPC、停用、自测排除和当前页面删除。语言偏好与统计开关保存在浏览器本地。事件保留 30 天。分析工作线程仅可加载本站资源。
- `npm test` 覆盖语言资源、隐私排除、事件负载、跨语言离线重载、真实示例、布局、分享入口和旧站跳转。若本机存在相邻的 LetVR 统计仓库，还会比对服务端协议。正式流量与隔离测试分开。

### LetVR 工具矩阵

- 三语首页在导入区后展示工具区，分析页在结果区后展示同一组工具。导航在小屏也保留 LetVR 入口。导出 JSON 或调用链后，用户可以选择在新标签页打开格式化或对比工具，需要自行粘贴内容。无需切换时可以关闭提示。
- 看板的「跨站推荐」按固定入口统计曝光、点击、到站和后续操作。工具区的 JSON、文本对比、独立开发工具箱和 AppRank 对应 `dex_json`、`dex_diff`、`dex_indie` 和 `dex_dev`。导出后的两个位置分别为 `dex_export` 和 `dex_compare`。日语用户访问仅提供中英文的工具时进入英文版。对比语言时应以站点各自的语言为准。
- 同一页面实例同一阶段只计一次，目标页移除 URL 的 `via` 标记。完成指编辑后成功格式化或生成差异、在独立开发工具箱选定后续任务、或在 AppRank 导出测试清单。来访页面和工具页没有共享标识。普通链接只在本站记录动作。APKGuard 使用公开中文首页直链，不附带文件、包名、查询或跟踪参数。请区分匿名页面打开和独立访客，累计至少 100 次曝光和 30 次到站后再比较入口效果。
- 推荐脚本由站群统一构建，勿手工编辑 `web/letvr.js`。运行 `npm test` 验证本项目。若本机另有已构建的 LetVR 工具箱与统计工程，运行 `npm run test:matrix` 可离线联测两站，验证动作顺序、去重、切换语言、停用及数据边界。该测试拦截所有请求。

## 选型

建议将浏览器分析和原生扫描放在同一套 Rust 核心里，继续维护已有 Go CLI。Rust 在这组测试中扫描更快，尤其适合浏览器内重复检索。现有 Go CLI 仍承担正式发行、反射候选、HTML、SARIF、配置文件和 CI 退出码等功能。Rust 的 JSON 结构单独设计，不能直接替换读取原 Go JSON 的流水线。

- `src/dex.rs` 读取指令、payload、MUTF-8 和 DEX 表，按方法保留指令偏移。`src/lib.rs` 汇总跨 DEX 引用，使用符号编号记录调用关系。索引保留在 Worker 内，每次只返回当前页 60 条记录和选中目标的调用树。
- `src/mapping.rs` 按所属类、混淆名、参数及返回类型还原方法和字段。支持数组和重载，忽略带限定类名的内联帧。不会重建完整 R8 内联调用栈，也不解析所有 residualsignature 元数据。匹配类型数只能辅助判断文件是否匹配。
- `web/verify.js` 使用本地 [unkernel SDK](https://github.com/pithings/unkernel/tree/8c60aa6) 和其内置基础系统，在 Linux ARM64 下运行从本仓库交叉编译的 Go CLI。核验比较方法、字段、代码字符串和引用类型的去重数量。版本对比使用导入包作为新版本。两者使用原始签名，需要 JSPI。无需下载完整 Android 镜像，不执行 APK，不给虚拟机配置网络或持久磁盘。
- `web/sw.js` 只缓存构建时枚举的资源，含公开测试包、精简 mapping 和本地虚拟机。基础分析资源按构建清单缓存，含 Rust 引擎与三语工具页。兼容 JSPI 的浏览器在首次核验、对比或点击「缓存 CLI」时另存约 17 MiB，CLI 下载失败不影响已缓存的基础分析。用户文件不写入服务端、IndexedDB 或 Cache Storage。重新导入会结束分析线程。清理浏览器站点数据后需要联网重新缓存。
- 支持标准 DEX 035、037 至 040，以及含 classes*.dex 的 APK、ZIP、AAR、JAR。只含 JVM .class 的 JAR 没有可扫描的 DEX。Manifest 为可选的二进制 XML 解析，不解析资源引用。隐藏 API 视图标记 CSV 中的直接受限引用。反射、动态加载和运行时分派可能产生额外调用。Rust 识别 invoke-polymorphic，原 Go 扫描器对这类指令的覆盖范围不同。
- 主文件上限 512 MiB，最多 128 个 DEX，累计解压后不超过 256 MiB，辅助文件各 128 MiB。CLI 核验或对比的输入包合计最多 128 MiB。设备内存不足时可能提前失败。浏览器调用链最多 500 个节点和 12 层，同一调用者按 DEX 分组并列出次数及首个偏移。JSON 列表导出最多 25,000 项，超出时可缩小查询范围。

## 原生运行

```sh
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
cargo build --release --locked
target/release/dexfinder-rs --dex-file testdata/test.apk --stats --format json
target/release/dexfinder-rs --dex-file testdata/test.apk --mapping testdata/test_mapping.txt \
  --query 'android.location.LocationManager#requestLocationUpdates' --trace --depth 4
target/release/dexfinder-rs --help
```

文本和 JSON 均可使用。范围可选 all、callee、caller、method、field、string、table、hidden。caller 匹配调用方并列出其引用目标，次数和调用树仍按全包汇总。hidden 需配合 `--api-flags`。完整 DEX 成员签名区分大小写，关键字忽略大小写。

## 性能和一致性

Apple M4、macOS arm64、Go 1.25.6、Rust 1.93.1。每项交替启动两种原生 CLI，分别暖机 2 次再取 15 次的墙钟中位数。包括进程启动、输入读取、索引、查询及输出，标准输出重定向到空设备。扫描使用 `--stats`，检索使用 `--query requestLocationUpdates --scope callee --format json`，带 mapping 测试使用 `--stats --mapping testdata/test_mapping.txt`。两种 CLI 的序列化结构有差异。

| 样本 | 工作负载 | Go (ms) | Rust (ms) | Go 时间 / Rust 时间 |
| --- | --- | ---: | ---: | ---: |
| test.apk | 扫描 | 10.83 | 7.56 | 1.43× |
| test.apk | 检索 | 12.20 | 8.43 | 1.45× |
| test.apk | 扫描并加载 mapping | 24.65 | 19.28 | 1.28× |
| AndroidX 双 DEX | 扫描 | 125.99 | 95.38 | 1.32× |
| AndroidX 双 DEX | 检索 | 152.66 | 107.06 | 1.43× |
| 重复 16 份 DEX | 扫描 | 113.11 | 61.31 | 1.84× |
| 重复 16 份 DEX | 检索 | 114.47 | 62.51 | 1.83× |
| 重复 16 份 DEX | 扫描并加载 mapping | 127.11 | 74.81 | 1.70× |

`test.apk` 含 836 个类。AndroidX 样本由本地十份 AAR 的 classes.jar 经 D8 生成，包含 7,310 个类、43,171 个方法引用、22,044 个字段引用、11,157 个代码字符串。逐个比较三个样本的所有方法和字段签名、总次数、调用方及其次数，均与 Go 一致。对应去重签名数为 6,633、65,215 和 6,633。重复样本放大解压和指令扫描，但重复使用相同符号，不能将这组加速比外推至大型商业 APK。

用 macOS `/usr/bin/time -l` 单次测得 AndroidX 扫描峰值 RSS 为 Go 103.3 MiB、Rust 83.4 MiB。原生文件分别为 3,701,090 和 1,338,400 字节，构建选项不同。浏览器本地离线单次导入 AndroidX 到显示统计，Chromium 为 136 ms，WebKit 为 124 ms。这包括 Worker 和 Wasm 初始化，不与原生 CLI 的多轮中位数直接比较。

```sh
go test ./...
go build -o target/dexfinder-go ./cmd/dexfinder
python3 scripts/benchmark.py
# 可选，需要脚本中列出的 Gradle 缓存和 Android SDK Build Tools 36.1.0
python3 scripts/androidx-sample.py
python3 scripts/benchmark.py target/androidx.zip
```

## 构建、验收和部署

Node 24.20+、Go、Rust、Python 3.10+。构建使用锁文件，输出目录 dist 会重新生成。分析器不依赖远程 CDN。

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked --root ./target/wasm-tools
npm ci --ignore-scripts
npm run build
npx playwright install chromium webkit
npm test
node scripts/server.mjs
```

本地预览地址为 http://127.0.0.1:4173/ 。测试自行启动临时服务，Chromium 在断网后重载，WebKit 在本地服务关闭后重载。若存在 target/androidx.zip 还会对这个样本做回归。覆盖 320 至 1440 CSS 像素和断点两侧，未覆盖实体设备。

生产环境使用独立 Cloudflare Pages 项目 `dexfinder-letvr`，生产分支 `main`。域名绑定和 CNAME 首次创建后无需重复设置。使用项目锁定的 Wrangler，不依赖其他站点的安装目录。

按相邻 sites 的部署说明配置 `CLOUDFLARE_ACCOUNT_ID`。发布脚本优先读取 `CLOUDFLARE_API_TOKEN`，未配置时从本机 `~/.cf-token` 读取。脚本只把令牌传给 Wrangler，不向浏览器测试或构建命令传递。

```sh
# 从工程根目录发布，先运行 Rust、Go 测试、构建和本地浏览器回归
npm run deploy
# 不发布，仅对比当前 dist 和线上文件并复跑线上验收
npm run verify:prod
```

发布后脚本会等待自定义域名返回本次构建的缓存脚本，逐字节核对主脚本、Worker 和 Wasm，并用 Chromium 断网重载后跑完整流程。若上传后验证失败，先检查线上版本，再从 Pages 项目的 Deployments 页面选择上一次验证通过的生产版本回退。部署或回退后，关闭全部旧标签页并重新打开，让新版本激活。
