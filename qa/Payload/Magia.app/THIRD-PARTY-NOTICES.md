# 第三方组件声明（THIRD-PARTY NOTICES）

本文件登记**由本项目加入**、随产物一同分发、且**不属于原包版权方**的第三方文件。

`assets/`、`lib/`、`res/` 中的材料按各自实际来源、修改记录和适用许可确定归属。
基础 APK 本身可能已包含原游戏内容、上游软件及汉化或项目修改；来自某个基线，
或与公开中文化 1.1.9 的成员字节相同，只证明传递关系，不证明是未修改的官方原版。
下面登记已识别的自由软件、字体及其他项目加入材料；实际贡献与素材边界另见
`LICENSE.additional-terms` 第 3 条及 `docs/distribution-rights.md`。

> **判据**：`assets/` 或 `lib/` 下的文件，只要**不来自基础 APK**，就必须在这里有一条。
> `tools/check-third-party-notices.py` 在 CI 里按 `baseline/baseline.json` 核对——
> 清单里 `kind=add` 或标为非原包的二进制，一个都不许缺条目。

---

## libaria2c（`lib/arm64-v8a/libaria2c_ossl.so`、`lib/armeabi-v7a/libaria2c_ossl.so`、`lib/arm64-v8a/libaria2c_gnutls.so`、`lib/armeabi-v7a/libaria2c_gnutls.so`）

| | |
|---|---|
| 软件 | aria2 —— The high speed download utility，v1.37.0，编译为**进程内共享库**（ET_DYN），**双 TLS 后端** |
| 版权 | Copyright (C) 2006, 2019 Tatsuhiro Tsujikawa |
| 许可 | **GNU General Public License v2 或（由你选择）任何更新版本**；openssl 组附 OpenSSL 链接例外；gnutls 组额外静态链入 LGPL 组件（见下） |
| 上游源码 | <https://github.com/aria2/aria2>，tag `release-1.37.0` |
| 怎么来的 | 2026-10-04 重建（实际 run `37206999988`，源码 `c57ee511`）用 Android NDK r25c（clang 14.0.7）交叉编译。**两个 ABI 均 minSdk 21**：armv7 用 `-D_LIBCPP_HAS_NO_OFF_T_FUNCTIONS` + `compat_arm.c` 消除 libc++ 对 fseeko/ftello（32 位 bionic 为 API24）的引用，动态符号表对 API21 零缺口。openssl 组 TLS=OpenSSL 1.1.1w；gnutls 组 TLS=GnuTLS 3.8.3 + nettle 3.9.1 + GMP 6.3.0。共同静态依赖 libxml2 2.9.14 / zlib 1.3.1 / sqlite3 3.44.2 / libssh2 1.11.0。`-fvisibility=hidden` + `-Wl,-Bsymbolic` + version script 只导出 4 个 JNI 入口（`JNI_OnLoad` / `nativeStart` / `nativeIsRunning` / `nativeWaitStopped`，`@@CNARIA2LIB_1.0`），TLS 库符号**零泄漏**；`-Wl,-z,max-page-size=16384` 使 LOAD 段 `p_align=0x4000`，4KB/16KB 页设备通吃。NEEDED 仅 liblog/libdl/libm/libc。本次实际源码及构建清单见 `third-party/source/`，结构对拍与 API21／16K 自检均通过 |
| sha256 | `libaria2c_ossl.so`（arm64-v8a）= `c96d244118d920d8f7f2691611d865aa7495ca27562889a8fd130b9fea72ceb7`<br>`libaria2c_ossl.so`（armeabi-v7a）= `e3c2f1ed70942fa6a636f109104bfa16ac711cde93b1223c6bb79200a1a165ba`<br>`libaria2c_gnutls.so`（arm64-v8a）= `0124b5199efeda5e1cf2560b8ccb903ffda36eeee703fcabfbc5e24f2a31ff0e`<br>`libaria2c_gnutls.so`（armeabi-v7a）= `662d2a5d7f6c40acdebcb1e0f50f73cf04758b09f425002640a6d647d7a03775` |

**用途**：进程内 aria2 下载引擎（备用，或构建期选择作为主引擎）。**两组一起打包**
（文件名/SONAME 各异，bionic 按 SONAME 去重，故必须是重链产物而非 cp 改名）。
默认加载 openssl 组；`Aria2EngineFailover` 的 dead-man's switch 在**原生崩溃**（进程死、
armed 标记留在盘上）或**加载期失败**时自动换到另一组，连续 4 次死亡后放弃、回退
自建引擎。控制面是 loopback JSON-RPC，aria2 以线程跑在调用进程内。经
`System.loadLibrary` 由 linker 加载（落点在只读 nativeLibraryDir），**无 exec**——
绕开 Android 10+ 的 SELinux W^X 闸与 16KB 页对齐限制（与 libarchive 同思路）。

> **运行结构变化（2026-08-16）**。旧版使用 Zackptg5 的预编译 aria2c 可执行
> 文件并以独立子进程运行，后来改为进程内 JNI 共享库，旧的两个 exec 二进制已删除。
> 是否构成同一组合程序，须结合调用方式、通信内容及实际耦合判断；同进程或
> 独立进程本身都不单独决定聚合边界（见 [GNU FAQ](https://www.gnu.org/licenses/gpl-faq.en.html#GPLPlugins)）。
> 本项目受 GPL 覆盖的自有贡献按 GPLv3 分发；aria2 的 GPLv2-or-later 条款允许选择 GPLv3。
> aria2 源码所载 OpenSSL 例外适用于其授权范围内的代码，不自动代替其他贡献者对
> JNI 胶水或宿主代码的许可。GnuTLS/nettle/GMP 须按各自适用的 GPL/LGPL 条款履行
> 源码等义务；本次网络交付提供完整对应源码与必要重建输入，不以书面要约代替。
> 原游戏引擎及素材不会因此获得 GPL 再许可。

### 独立下载宿主（后续构建）

新代码通过 `CNAria2WorkerProvider` 在私有 `:cnaria2worker` Android 进程加载上述四份库；游戏进程只传递启动参数、运行状态和停止等待时间，文件传输继续使用既有 loopback JSON-RPC。专用进程的 Application 不加载原游戏引擎、不运行游戏安装器；普通游戏入口保留原启动行为。源代码、两组 TLS 后端、断点续传、取消与线路规则均保留。公开 1.1.9 的 APK 未因许可补充包改变运行架构；新架构须经对应 APK 实机验收后才作为新版交付。

项目自有代码的引擎组合许可例外见 `LICENSE.additional-terms` §6；其范围不包含 aria2 等第三方代码。独立宿主仍按 aria2 适用 GPL 条款交付全部对应源码与构建材料，不将独立进程当作免除源码义务的理由，也不将该例外当作原游戏素材授权。

### OpenSSL 链接例外

openssl 组（`libaria2c_ossl.so`）**静态链入** OpenSSL 1.1.1w。aria2 的源码文件头
带有作者给出的例外（见 `release-1.37.0` 的 `src/*.cc` 头部，原文）：

> In addition, as a special exception, the copyright holders give permission to
> link the code of portions of this program with the OpenSSL library under
> certain conditions as described in each individual source file, and distribute
> linked combinations including the two. You must obey the GNU General Public
> License in all respects for all of the code used other than OpenSSL.

上述例外允许在其适用范围内链接 OpenSSL；项目 JNI 胶水和宿主的相应贡献，
仍须依据各自权利人已经给出的许可判断。没有单独写出的例外不自动证明不兼容：
作者自行以 GPL 发布并专门设计与相应设施工作的代码，可能存在隐含例外，
GNU FAQ 同时建议明确表达。此类判断须由具体发布与设计事实支持，不能替其他
作者增授权限（见 [GNU FAQ](https://www.gnu.org/licenses/gpl-faq.html)）。

### GnuTLS 组（LGPL 组件）

gnutls 组（`libaria2c_gnutls.so`）的 TLS 路径 100% 走 **GnuTLS 3.8.3**，静态链入
**GnuTLS 3.8.3（LGPL-2.1-or-later）+ nettle 3.9.1（LGPL-3.0-or-later）+ GMP 6.3.0
（LGPL-3.0-or-later 与 GPL-2.0-or-later 双许可）**（内嵌的 libcrypto 1.1.1w 仅供
libssh2 的 SFTP 原语，非 TLS 路径）。静态链接 LGPL 库进 GPLv3 工作是许可的；
LGPL 第 4(d) 条要求的「可重链对象/源码」与本项目对 aria2 的对应源码义务
（下方）合并履行——交付必须包含全部静态链入组件、补丁及可整体重建的脚本；发布前逐项核验。

**本地补丁**（F-024）：`tools/aria2/patches/0001-console-android-log-sink.patch`
把 aria2 控制台输出对象换成 Android log sink（直进 logcat，不再重定向宿主进程
fd 1/2）。改动仅限 `src/console.cc`，由编译期 `-DANDROID_LOG_SINK` 宏激活；
构建脚本 `tools/build-aria2.sh` 幂等应用并自检 sink 已编入。对应源码义务里，
这份补丁随本仓库交付。

### 对应源码交付与版本覆盖

2026-08-17 的原始 `aria2c-so.zip` 构建归档及原脚本未保留；不再宣称该原始归档可索取或可逐位复现。现存重建配方与原始存档分别标示。

原压缩包或脚本原件未保留，本身不证明完整对应源码缺失。后续归档可以补交旧版材料，前提是包含该版本实际对应的源码、修改及必要构建信息；GPL 不普遍要求重建产物的哈希逐字节相同（见 [GNU FAQ](https://www.gnu.org/licenses/gpl-faq.en.html#MustSourceBuildToMatchExactHashOfBinary)）。现有交付清单明确绑定 2026-10-04 重建的四份 aria2 库；对其他旧库的覆盖仍待核对对应关系，确认完整后可由新版归档一并交付。既有书面要约按其适用条款继续履行。

`tools/build-aria2.sh`、`tools/aria2/` 和 `.github/workflows/build-aria2.yml` 是重建配方。新的构建保留 aria2 1.37.0、OpenSSL 1.1.1w、GMP 6.3.0、nettle 3.9.1、GnuTLS 3.8.3、libxml2 2.9.14、libssh2 1.11.0、sqlite3 3.44.2、zlib 1.3.1 的全部源码归档及原许可，JNI 胶水、兼容代码、链接配置、Android log sink 补丁、NDK 身份、构建脚本、源码输入及四份产物 SHA-256。

新版本采用 GPLv3 §6(d) 的网络交付方式：公开 APK 同页提供 `magireco-legacy-client-<版本>-corresponding-source.zip`，入口是 [个人公开发布页](https://github.com/HiiragiNemu/ProgettoMagius-1/releases/latest)。此 ZIP 必须包含自有补丁及工具的实际受审源码、对应 aria2 重建输入和二进制摘要、其他必需依赖与构建说明。维护仓私有化后仍可匿名下载；不能只链接到私有维护仓、组织仓、短期 Actions artifact 或上游首页。

**发布闸门**：源码 ZIP 通过成员摘要核验，aria2 的四份实际 APK 库与源码构建清单逐一匹配，才允许分发新 APK。未完成重建和验收的候选不记为已交付；构建配方相似或功能摘要相同不证明旧二进制的对应源码已经恢复。

本声明仅登记组件许可及交付事实。aria2 的 [上游源码](https://github.com/aria2/aria2) 和 OpenSSL 例外不授予原游戏代码、引擎或素材的再许可权；组合分发权利仍需另行核定。

---

## libarchive（`lib/arm64-v8a/libarchive.so`、`lib/armeabi-v7a/libarchive.so`）

| | |
|---|---|
| 软件 | libarchive 3.7.4 的 JNI 封装（进程内解压 zip） |
| 版权 | Copyright (c) 2003-2024 Tim Kientzle 及 libarchive 贡献者 |
| 许可 | **BSD 2-Clause License**（与 GPLv3 兼容，无 copyleft / 无静态链接义务） |
| 上游源码 | <https://github.com/libarchive/libarchive>，tag `v3.7.4` |
| 交叉编译 | 两份实际库与 2026-08-20 CI 重建提交 `770a23fa3e1c26af37068660d460f805d14ff73d`、公开源码提交 `a909fc537e9307a6364f159aad9dc9f7a58560e0` 的相应 Git blob 一致，SHA-256 见下表。对应 `tools/build-libarchive.sh` 构建双 ABI `arm64-v8a / armeabi-v7a`，minApi 21；使用 NDK **clang++ C++ 驱动及 `-static-libstdc++`**，共同编译 `archive_jni.cpp`、`archive_core.cpp` 并静态链入 libarchive 3.7.4 与 zlib 1.3.1，包含 `-Wl,--no-undefined` 与 16KB 最大页对齐参数。历史 workflow 对两份源码归档钉 SHA-256；NDK 则使用 runner 的 `ANDROID_NDK_HOME`，打印 `Pkg.Revision` 并对非 `27.*` 版本发出警告，**没有严格锁定完整 revision**。仅凭该 workflow 不推断当次构建的精确 NDK 版本；此前「clang C 驱动、未使用 `-static-libstdc++`」的说明不适用于这两份库。 |
| sha256 | `libarchive.so`（arm64-v8a）= `10b479e8715114df758eb0a6722bf52c96d2d75ffe80bb7039378bea63ee5071`<br>`libarchive.so`（armeabi-v7a）= `6e7966634e70cd1cfb8d15bdc26b9e06931af2c77c78c8ffe74b6afeac297a42`<br>（与 `baseline.json` 的 `post` pin 同值；R3-01：此前沿用了旧 libcnzip.so 的哈希） |

**用途**：解压基础资源包（zip），替代 `java.util.zip.ZipFile`。资源包含「冗余
ZIP64」结构（普通 EOCD 自洽却多挂一个 zip64 EOCD），老设备 ZipFile 可能报
「结构非法」；libarchive 实测能正确处理。经 `System.loadLibrary` 由 linker 加载
（落点在只读的 nativeLibraryDir），**无 exec**——绕开 Android 10+ 的 SELinux
W^X 闸与 16KB 页对齐限制，这是从 exec bsdtar 改为 JNI 的原因。进程内解压，
不向任何其他部分传播许可证。

**zlib**：静态链入，zlib 许可证（zlib License，与 GPLv3 兼容）。zlib 的版权声明
随 libarchive 的构建产物一并保留。

---

## ShadowHook（`lib/arm64-v8a/libshadowhook.so`、`lib/armeabi-v7a/libshadowhook.so`）

| | |
|---|---|
| 软件 | ShadowHook（bytedance/android-inline-hook），v2.0.1（取自 `.so` 内嵌版本串） |
| 版权 | Copyright (c) 2021-2026 ByteDance Inc. |
| 许可 | **MIT License** |
| 上游 | <https://github.com/bytedance/android-inline-hook>，tag `v2.0.1` |
| 怎么来的 | **CI 从上游源码构建**（`magia-native/CMakeLists.txt` 的 `FetchContent`，`GIT_TAG v2.0.1`）。仓库里那两个 `.so` 是同版本的既有副本，每次构建都会被 CI 的产物覆盖 |

**用途**：`libMagiaLegacy.so` 的 inline hook 后端，被它按 `DT_NEEDED` 动态链接。

**我们改过它的源码**（MIT 不要求声明改动，但本项目附加条款第 1 条要求不得掩饰
来源，所以照实写）。构建时对 shadowhook 源码打三处 `sed`，见
`magia-native/CMakeLists.txt` 里逐条带理由的注释：

1. 去掉 `-Weverything -Werror`——Clang 18 新增的警告类在 v2.0.1 写就时还不存在，
   `-Werror` 会让它自己编不过；
2. 让 linker mod 初始化失败变成非致命；
3. 放宽 version script 的 `--no-undefined-version`（各架构专有符号列在同一份
   `.map.txt` 里，lld 18 会判成错误）。

因此随包分发的 `libshadowhook.so` 是**改动过的构建**，不是上游原版二进制。

MIT 要求版权声明与许可全文随副本一同提供：

```
MIT License

Copyright (c) 2021-2026 ByteDance Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 当前公开 1.1.9 的原生字体：Magius Round Symbols Bold

本节对应公开 APK 1.1.9（SHA-256：
`bda60d8afda79d95bd4f9f5899270cc66107268008d335d744b75a486eb6a020`），
不是根据兼容文件名推断许可，也不把历史构建的描述当作当前产物。

| APK 内路径 | 实际字体 | 大小 | SHA-256 |
|---|---|---:|---|
| `assets/fonts/mbm_20160902.ttf` | Magius Round Symbols / Bold | 6,983,356 | `a6adbd53d4d061c54a210194d800fafd989f656a6bd5334843fc069c08ed8f48` |
| MTF4a5kp.ttf（同在 assets/fonts 目录，属于最终 APK 输出） | 同上，相同字节 | 6,983,356 | 同上 |

- 上游为寒蝉全圆体 ChillRoundF Bold 3.200 的补字版本，内部家族名已改为 Magius Round Symbols。
- 保留的上游版权记录为 `{Kosugi Maru}{Justfont}{Maoken}{ChillType}` 及 `Copyright(C)2010 MOTOYA CO.,LTD.`；完整上游说明见随包 font-licenses/ChillRoundF-UPSTREAM.txt。
- 字体使用 SIL Open Font License 1.1，完整许可证见随包 font-licenses/ChillRoundF-OFL.txt。
- 按 font194-manifest.json 记录添加 15 个字符。补充来源包括 Apache-2.0 的 Droid 轮廓及项目符号，以及 OFL-1.1 的 Noto Sans CJK。分别保留 Apache-Droid-NOTICE.txt、Magius-Symbols-NOTICE.txt、Noto-CJK-OFL.txt。项目新增工作不抹去上述来源。
- 两份原生字体的实际字节与清单中 TTDaYuanGB3.ttf 的审核产出一致。兼容文件名本身不表示来自腾祥、Adobe 或小米。
- 此表核对的是公开成品 ZIP 成员；MTF 的最终覆盖由构建流程完成，不声称它是当前维护仓中的独立存储文件。

### 历史说明与下载资源的边界

此前关于 MagiReco CN Medium / Source Han / Apache-2.0 的说明描述历史载体，
不适用于上述公开 1.1.9 的两份原生字体。旧版 1.0.186 的恢复说明保留在历史记录中。

随包 1.0.194 的 MODIFICATIONS.md 中“原生 MTF 与 mbm 历史字节不动”描述当时
补字阶段，未反映公开 1.1.9 的最终覆盖结果；以本节绑定的实际 APK 文件为准。
该旧记录仅作来源追溯，不作为当前文件身份声明。

TTZhiHeiGB3-W4.ttf、TTDaYuanGB3.ttf 及 Web mbm 文件属于另行下载或构建输入时，
须按各自实际分发包的清单单独核对；不能以原生 APK 中两个文件的结论代替它们。
MiSans 等其他输入保留各自上游许可，不因与 GPL 软件同包就改授 GPL。

后续构建如果更换字体，应同步更新这一身份表及随包说明，而不是复用历史名称与许可。

## 不在此列的（说明，免得下次又搞混）

- **`assets/magia/logo.png`** —— 下载浮层的 logo，**原样取自国服官方包**，一个字节
  没改，归原包版权方，见 `LICENSE.additional-terms` §3，**不归 GPLv3**。
  它不在本基线（日服 / Totentanz 一脉）里、重建不出来，所以只能整份存着——
  与 85 个汉化图集同处，不在工程树里，构建时按 sha256 取回。
- **`assets/magia/background_light.png`** —— 下载浮层的背景，**原样取自基线树里的
  `assets/resource/image_native/bg/web/web_common0.png`**，一个字节没改，同样归原包
  版权方。它**哪儿都不存**：`baseline.json` 里那条 op 是 `from: baseline` + `src`，
  构建时从基线树拷过来，post hash 照常核对。
- **`lib/*/libMagiaLegacy.so`** —— 本项目自制，源码在 `magia-native/`，归 GPLv3。
- **`assets/fonts/witchText-export.png`** —— 在原包位图字体基础上重绘的汉化图集，
  原素材权利与实际制作者的汉化重绘贡献分别保留，见 `LICENSE.additional-terms` §3
  及 `docs/distribution-rights.md`；不因列为原素材衍生就抹去制作者的修改劳动。
  它和另外 84 个汉化图集一样**不在本仓库**：构建时按 sha256 取回（`baseline.json`
  的 `overlay` 段）。配套的 `.fnt` 是原包原样，由基线树提供。
- **`res/xml/network_security_config.xml`** —— 本项目自制配置，归 GPLv3。
- **`assets/magia/localstate.js`** —— 本项目自制的前端脚本（本地状态覆盖层），
  由 `CNDeckState` 注入页面，归 GPLv3。它**不含任何第三方代码**：没有引入 jQuery、
  没有 polyfill，全篇只用 `XMLHttpRequest` 与 `JSON` 两个宿主对象。
  之所以是 asset 而不是 Java 里的字符串常量，见 `CNDeckState` 类注释。

### 后续加入的素材与配置（不是 GPL 再许可）

- `assets/magia/bgm1.ogg`、`assets/magia/bgm2.ogg`：游戏音乐的已有转码副本；音乐权利归原权利人，不因转码改为本项目原创。
- `assets/magia/bgm.json`：上述音乐的循环点配置；配置修改与音乐本体的许可分别处理。
- `assets/magia/background_night.png`、`assets/magia/background_day.png`、`assets/magia/background_sunset.png`：用户提供、要求原样使用的背景；未取得把这些画面改授 GPL 的权利证明，仍按第三方素材处理。
- `assets/resource/sound_native/bgm/bgm01_anime07_hca.hca`、`assets/resource/sound_native/bgm/bgm02_anime07_hca.hca`、`assets/resource/sound_native/bgm/bgm02_anime11_hca.hca`、`assets/resource/sound_native/bgm/bgm03_story14_hca.hca`：日服原版音频，保留原权利人归属。
- `assets/package/top/toppage_bg_02.ExportJson`：原标题动画配置上的音乐事件修订；修改说明保留，原游戏动画及素材不改授 GPL。

上述材料的现有使用和组合分发权利须单独核定。本声明和维护仓可见性的变化均不构成权利人许可。

## 本地业务解释器

沿用 Mozilla Rhino 1.7.15；许可、上游地址及固定摘要见 `offline/third_party/rhino/`。
Android 运行包保留解释器类，排除独立桌面 shell/Swing 调试器；源码交付包含完整对应上游源码。

## 随包更新说明与影片文件索引

- `assets/magia/update-history.json`：项目维护的已发布版本更新说明，供新安装尚无本地记录时阅读；属于项目文档，不是原游戏文本。
- `assets/magia/movie_inventory.tsv`：项目整理的影片相对路径与文件大小索引，用于检查资源完整性；只含索引，不包含影片数据。索引整理与相应代码属于项目工作，影片本身保留原权利归属。

## 中文成品、第三方译文与项目贡献

当前项目成品的大部分文本及剧情已经中文化；这不等于原游戏权利自动转移，
也不等于中文译文、图像修改和程序代码都属于原游戏作者。
本项目及实际参与者制作的成果、圆环记录 Wiki 等外部译文、原游戏底层素材，
按具体来源分别登记。完整说明见 `docs/distribution-rights.md`。


## iOS AAC host
FFmpeg n7.1.3 libavcodec and libavutil (LGPL 2.1 or later). Source https://github.com/FFmpeg/FFmpeg/tree/f46e514491172d15bd74b4abb1814cd2f05a763e . Rebuild and relink using original/audio/build_player.sh in https://github.com/a82059955-del/magia/tree/ios-0.9.1-resources .

                  GNU LESSER GENERAL PUBLIC LICENSE
                       Version 2.1, February 1999

 Copyright (C) 1991, 1999 Free Software Foundation, Inc.
 <https://fsf.org/>
 Everyone is permitted to copy and distribute verbatim copies
 of this license document, but changing it is not allowed.

[This is the first released version of the Lesser GPL.  It also counts
 as the successor of the GNU Library Public License, version 2, hence
 the version number 2.1.]

                            Preamble

  The licenses for most software are designed to take away your
freedom to share and change it.  By contrast, the GNU General Public
Licenses are intended to guarantee your freedom to share and change
free software--to make sure the software is free for all its users.

  This license, the Lesser General Public License, applies to some
specially designated software packages--typically libraries--of the
Free Software Foundation and other authors who decide to use it.  You
can use it too, but we suggest you first think carefully about whether
this license or the ordinary General Public License is the better
strategy to use in any particular case, based on the explanations below.

  When we speak of free software, we are referring to freedom of use,
not price.  Our General Public Licenses are designed to make sure that
you have the freedom to distribute copies of free software (and charge
for this service if you wish); that you receive source code or can get
it if you want it; that you can change the software and use pieces of
it in new free programs; and that you are informed that you can do
these things.

  To protect your rights, we need to make restrictions that forbid
distributors to deny you these rights or to ask you to surrender these
rights.  These restrictions translate to certain responsibilities for
you if you distribute copies of the library or if you modify it.

  For example, if you distribute copies of the library, whether gratis
or for a fee, you must give the recipients all the rights that we gave
you.  You must make sure that they, too, receive or can get the source
code.  If you link other code with the library, you must provide
complete object files to the recipients, so that they can relink them
with the library after making changes to the library and recompiling
it.  And you must show them these terms so they know their rights.

  We protect your rights with a two-step method: (1) we copyright the
library, and (2) we offer you this license, which gives you legal
permission to copy, distribute and/or modify the library.

  To protect each distributor, we want to make it very clear that
there is no warranty for the free library.  Also, if the library is
modified by someone else and passed on, the recipients should know
that what they have is not the original version, so that the original
author's reputation will not be affected by problems that might be
introduced by others.

  Finally, software patents pose a constant threat to the existence of
any free program.  We wish to make sure that a company cannot
effectively restrict the users of a free program by obtaining a
restrictive license from a patent holder.  Therefore, we insist that
any patent license obtained for a version of the library must be
consistent with the full freedom of use specified in this license.

  Most GNU software, including some libraries, is covered by the
ordinary GNU General Public License.  This license, the GNU Lesser
General Public License, applies to certain designated libraries, and
is quite different from the ordinary General Public License.  We use
this license for certain libraries in order to permit linking those
libraries into non-free programs.

  When a program is linked with a library, whether statically or using
a shared library, the combination of the two is legally speaking a
combined work, a derivative of the original library.  The ordinary
General Public License therefore permits such linking only if the
entire combination fits its criteria of freedom.  The Lesser General
Public License permits more lax criteria for linking other code with
the library.

  We call this license the "Lesser" General Public License because it
does Less to protect the user's freedom than the ordinary General
Public License.  It also provides other free software developers Less
of an advantage over competing non-free programs.  These disadvantages
are the reason we use the ordinary General Public License for many
libraries.  However, the Lesser license provides advantages in certain
special circumstances.

  For example, on rare occasions, there may be a special need to
encourage the widest possible use of a certain library, so that it becomes
a de-facto standard.  To achieve this, non-free programs must be
allowed to use the library.  A more frequent case is that a free
library does the same job as widely used non-free libraries.  In this
case, there is little to gain by limiting the free library to free
software only, so we use the Lesser General Public License.

  In other cases, permission to use a particular library in non-free
programs enables a greater number of people to use a large body of
free software.  For example, permission to use the GNU C Library in
non-free programs enables many more people to use the whole GNU
operating system, as well as its variant, the GNU/Linux operating
system.

  Although the Lesser General Public License is Less protective of the
users' freedom, it does ensure that the user of a program that is
linked with the Library has the freedom and the wherewithal to run
that program using a modified version of the Library.

  The precise terms and conditions for copying, distribution and
modification follow.  Pay close attention to the difference between a
"work based on the library" and a "work that uses the library".  The
former contains code derived from the library, whereas the latter must
be combined with the library in order to run.

                  GNU LESSER GENERAL PUBLIC LICENSE
   TERMS AND CONDITIONS FOR COPYING, DISTRIBUTION AND MODIFICATION

  0. This License Agreement applies to any software library or other
program which contains a notice placed by the copyright holder or
other authorized party saying it may be distributed under the terms of
this Lesser General Public License (also called "this License").
Each licensee is addressed as "you".

  A "library" means a collection of software functions and/or data
prepared so as to be conveniently linked with application programs
(which use some of those functions and data) to form executables.

  The "Library", below, refers to any such software library or work
which has been distributed under these terms.  A "work based on the
Library" means either the Library or any derivative work under
copyright law: that is to say, a work containing the Library or a
portion of it, either verbatim or with modifications and/or translated
straightforwardly into another language.  (Hereinafter, translation is
included without limitation in the term "modification".)

  "Source code" for a work means the preferred form of the work for
making modifications to it.  For a library, complete source code means
all the source code for all modules it contains, plus any associated
interface definition files, plus the scripts used to control compilation
and installation of the library.

  Activities other than copying, distribution and modification are not
covered by this License; they are outside its scope.  The act of
running a program using the Library is not restricted, and output from
such a program is covered only if its contents constitute a work based
on the Library (independent of the use of the Library in a tool for
writing it).  Whether that is true depends on what the Library does
and what the program that uses the Library does.

  1. You may copy and distribute verbatim copies of the Library's
complete source code as you receive it, in any medium, provided that
you conspicuously and appropriately publish on each copy an
appropriate copyright notice and disclaimer of warranty; keep intact
all the notices that refer to this License and to the absence of any
warranty; and distribute a copy of this License along with the
Library.

  You may charge a fee for the physical act of transferring a copy,
and you may at your option offer warranty protection in exchange for a
fee.

  2. You may modify your copy or copies of the Library or any portion
of it, thus forming a work based on the Library, and copy and
distribute such modifications or work under the terms of Section 1
above, provided that you also meet all of these conditions:

    a) The modified work must itself be a software library.

    b) You must cause the files modified to carry prominent notices
    stating that you changed the files and the date of any change.

    c) You must cause the whole of the work to be licensed at no
    charge to all third parties under the terms of this License.

    d) If a facility in the modified Library refers to a function or a
    table of data to be supplied by an application program that uses
    the facility, other than as an argument passed when the facility
    is invoked, then you must make a good faith effort to ensure that,
    in the event an application does not supply such function or
    table, the facility still operates, and performs whatever part of
    its purpose remains meaningful.

    (For example, a function in a library to compute square roots has
    a purpose that is entirely well-defined independent of the
    application.  Therefore, Subsection 2d requires that any
    application-supplied function or table used by this function must
    be optional: if the application does not supply it, the square
    root function must still compute square roots.)

These requirements apply to the modified work as a whole.  If
identifiable sections of that work are not derived from the Library,
and can be reasonably considered independent and separate works in
themselves, then this License, and its terms, do not apply to those
sections when you distribute them as separate works.  But when you
distribute the same sections as part of a whole which is a work based
on the Library, the distribution of the whole must be on the terms of
this License, whose permissions for other licensees extend to the
entire whole, and thus to each and every part regardless of who wrote
it.

Thus, it is not the intent of this section to claim rights or contest
your rights to work written entirely by you; rather, the intent is to
exercise the right to control the distribution of derivative or
collective works based on the Library.

In addition, mere aggregation of another work not based on the Library
with the Library (or with a work based on the Library) on a volume of
a storage or distribution medium does not bring the other work under
the scope of this License.

  3. You may opt to apply the terms of the ordinary GNU General Public
License instead of this License to a given copy of the Library.  To do
this, you must alter all the notices that refer to this License, so
that they refer to the ordinary GNU General Public License, version 2,
instead of to this License.  (If a newer version than version 2 of the
ordinary GNU General Public License has appeared, then you can specify
that version instead if you wish.)  Do not make any other change in
these notices.

  Once this change is made in a given copy, it is irreversible for
that copy, so the ordinary GNU General Public License applies to all
subsequent copies and derivative works made from that copy.

  This option is useful when you wish to copy part of the code of
the Library into a program that is not a library.

  4. You may copy and distribute the Library (or a portion or
derivative of it, under Section 2) in object code or executable form
under the terms of Sections 1 and 2 above provided that you accompany
it with the complete corresponding machine-readable source code, which
must be distributed under the terms of Sections 1 and 2 above on a
medium customarily used for software interchange.

  If distribution of object code is made by offering access to copy
from a designated place, then offering equivalent access to copy the
source code from the same place satisfies the requirement to
distribute the source code, even though third parties are not
compelled to copy the source along with the object code.

  5. A program that contains no derivative of any portion of the
Library, but is designed to work with the Library by being compiled or
linked with it, is called a "work that uses the Library".  Such a
work, in isolation, is not a derivative work of the Library, and
therefore falls outside the scope of this License.

  However, linking a "work that uses the Library" with the Library
creates an executable that is a derivative of the Library (because it
contains portions of the Library), rather than a "work that uses the
library".  The executable is therefore covered by this License.
Section 6 states terms for distribution of such executables.

  When a "work that uses the Library" uses material from a header file
that is part of the Library, the object code for the work may be a
derivative work of the Library even though the source code is not.
Whether this is true is especially significant if the work can be
linked without the Library, or if the work is itself a library.  The
threshold for this to be true is not precisely defined by law.

  If such an object file uses only numerical parameters, data
structure layouts and accessors, and small macros and small inline
functions (ten lines or less in length), then the use of the object
file is unrestricted, regardless of whether it is legally a derivative
work.  (Executables containing this object code plus portions of the
Library will still fall under Section 6.)

  Otherwise, if the work is a derivative of the Library, you may
distribute the object code for the work under the terms of Section 6.
Any executables containing that work also fall under Section 6,
whether or not they are linked directly with the Library itself.

  6. As an exception to the Sections above, you may also combine or
link a "work that uses the Library" with the Library to produce a
work containing portions of the Library, and distribute that work
under terms of your choice, provided that the terms permit
modification of the work for the customer's own use and reverse
engineering for debugging such modifications.

  You must give prominent notice with each copy of the work that the
Library is used in it and that the Library and its use are covered by
this License.  You must supply a copy of this License.  If the work
during execution displays copyright notices, you must include the
copyright notice for the Library among them, as well as a reference
directing the user to the copy of this License.  Also, you must do one
of these things:

    a) Accompany the work with the complete corresponding
    machine-readable source code for the Library including whatever
    changes were used in the work (which must be distributed under
    Sections 1 and 2 above); and, if the work is an executable linked
    with the Library, with the complete machine-readable "work that
    uses the Library", as object code and/or source code, so that the
    user can modify the Library and then relink to produce a modified
    executable containing the modified Library.  (It is understood
    that the user who changes the contents of definitions files in the
    Library will not necessarily be able to recompile the application
    to use the modified definitions.)

    b) Use a suitable shared library mechanism for linking with the
    Library.  A suitable mechanism is one that (1) uses at run time a
    copy of the library already present on the user's computer system,
    rather than copying library functions into the executable, and (2)
    will operate properly with a modified version of the library, if
    the user installs one, as long as the modified version is
    interface-compatible with the version that the work was made with.

    c) Accompany the work with a written offer, valid for at
    least three years, to give the same user the materials
    specified in Subsection 6a, above, for a charge no more
    than the cost of performing this distribution.

    d) If distribution of the work is made by offering access to copy
    from a designated place, offer equivalent access to copy the above
    specified materials from the same place.

    e) Verify that the user has already received a copy of these
    materials or that you have already sent this user a copy.

  For an executable, the required form of the "work that uses the
Library" must include any data and utility programs needed for
reproducing the executable from it.  However, as a special exception,
the materials to be distributed need not include anything that is
normally distributed (in either source or binary form) with the major
components (compiler, kernel, and so on) of the operating system on
which the executable runs, unless that component itself accompanies
the executable.

  It may happen that this requirement contradicts the license
restrictions of other proprietary libraries that do not normally
accompany the operating system.  Such a contradiction means you cannot
use both them and the Library together in an executable that you
distribute.

  7. You may place library facilities that are a work based on the
Library side-by-side in a single library together with other library
facilities not covered by this License, and distribute such a combined
library, provided that the separate distribution of the work based on
the Library and of the other library facilities is otherwise
permitted, and provided that you do these two things:

    a) Accompany the combined library with a copy of the same work
    based on the Library, uncombined with any other library
    facilities.  This must be distributed under the terms of the
    Sections above.

    b) Give prominent notice with the combined library of the fact
    that part of it is a work based on the Library, and explaining
    where to find the accompanying uncombined form of the same work.

  8. You may not copy, modify, sublicense, link with, or distribute
the Library except as expressly provided under this License.  Any
attempt otherwise to copy, modify, sublicense, link with, or
distribute the Library is void, and will automatically terminate your
rights under this License.  However, parties who have received copies,
or rights, from you under this License will not have their licenses
terminated so long as such parties remain in full compliance.

  9. You are not required to accept this License, since you have not
signed it.  However, nothing else grants you permission to modify or
distribute the Library or its derivative works.  These actions are
prohibited by law if you do not accept this License.  Therefore, by
modifying or distributing the Library (or any work based on the
Library), you indicate your acceptance of this License to do so, and
all its terms and conditions for copying, distributing or modifying
the Library or works based on it.

  10. Each time you redistribute the Library (or any work based on the
Library), the recipient automatically receives a license from the
original licensor to copy, distribute, link with or modify the Library
subject to these terms and conditions.  You may not impose any further
restrictions on the recipients' exercise of the rights granted herein.
You are not responsible for enforcing compliance by third parties with
this License.

  11. If, as a consequence of a court judgment or allegation of patent
infringement or for any other reason (not limited to patent issues),
conditions are imposed on you (whether by court order, agreement or
otherwise) that contradict the conditions of this License, they do not
excuse you from the conditions of this License.  If you cannot
distribute so as to satisfy simultaneously your obligations under this
License and any other pertinent obligations, then as a consequence you
may not distribute the Library at all.  For example, if a patent
license would not permit royalty-free redistribution of the Library by
all those who receive copies directly or indirectly through you, then
the only way you could satisfy both it and this License would be to
refrain entirely from distribution of the Library.

If any portion of this section is held invalid or unenforceable under any
particular circumstance, the balance of the section is intended to apply,
and the section as a whole is intended to apply in other circumstances.

It is not the purpose of this section to induce you to infringe any
patents or other property right claims or to contest validity of any
such claims; this section has the sole purpose of protecting the
integrity of the free software distribution system which is
implemented by public license practices.  Many people have made
generous contributions to the wide range of software distributed
through that system in reliance on consistent application of that
system; it is up to the author/donor to decide if he or she is willing
to distribute software through any other system and a licensee cannot
impose that choice.

This section is intended to make thoroughly clear what is believed to
be a consequence of the rest of this License.

  12. If the distribution and/or use of the Library is restricted in
certain countries either by patents or by copyrighted interfaces, the
original copyright holder who places the Library under this License may add
an explicit geographical distribution limitation excluding those countries,
so that distribution is permitted only in or among countries not thus
excluded.  In such case, this License incorporates the limitation as if
written in the body of this License.

  13. The Free Software Foundation may publish revised and/or new
versions of the Lesser General Public License from time to time.
Such new versions will be similar in spirit to the present version,
but may differ in detail to address new problems or concerns.

Each version is given a distinguishing version number.  If the Library
specifies a version number of this License which applies to it and
"any later version", you have the option of following the terms and
conditions either of that version or of any later version published by
the Free Software Foundation.  If the Library does not specify a
license version number, you may choose any version ever published by
the Free Software Foundation.

  14. If you wish to incorporate parts of the Library into other free
programs whose distribution conditions are incompatible with these,
write to the author to ask for permission.  For software which is
copyrighted by the Free Software Foundation, write to the Free
Software Foundation; we sometimes make exceptions for this.  Our
decision will be guided by the two goals of preserving the free status
of all derivatives of our free software and of promoting the sharing
and reuse of software generally.

                            NO WARRANTY

  15. BECAUSE THE LIBRARY IS LICENSED FREE OF CHARGE, THERE IS NO
WARRANTY FOR THE LIBRARY, TO THE EXTENT PERMITTED BY APPLICABLE LAW.
EXCEPT WHEN OTHERWISE STATED IN WRITING THE COPYRIGHT HOLDERS AND/OR
OTHER PARTIES PROVIDE THE LIBRARY "AS IS" WITHOUT WARRANTY OF ANY
KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE.  THE ENTIRE RISK AS TO THE QUALITY AND PERFORMANCE OF THE
LIBRARY IS WITH YOU.  SHOULD THE LIBRARY PROVE DEFECTIVE, YOU ASSUME
THE COST OF ALL NECESSARY SERVICING, REPAIR OR CORRECTION.

  16. IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN
WRITING WILL ANY COPYRIGHT HOLDER, OR ANY OTHER PARTY WHO MAY MODIFY
AND/OR REDISTRIBUTE THE LIBRARY AS PERMITTED ABOVE, BE LIABLE TO YOU
FOR DAMAGES, INCLUDING ANY GENERAL, SPECIAL, INCIDENTAL OR
CONSEQUENTIAL DAMAGES ARISING OUT OF THE USE OR INABILITY TO USE THE
LIBRARY (INCLUDING BUT NOT LIMITED TO LOSS OF DATA OR DATA BEING
RENDERED INACCURATE OR LOSSES SUSTAINED BY YOU OR THIRD PARTIES OR A
FAILURE OF THE LIBRARY TO OPERATE WITH ANY OTHER SOFTWARE), EVEN IF
SUCH HOLDER OR OTHER PARTY HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH
DAMAGES.

                     END OF TERMS AND CONDITIONS

           How to Apply These Terms to Your New Libraries

  If you develop a new library, and you want it to be of the greatest
possible use to the public, we recommend making it free software that
everyone can redistribute and change.  You can do so by permitting
redistribution under these terms (or, alternatively, under the terms of the
ordinary General Public License).

  To apply these terms, attach the following notices to the library.  It is
safest to attach them to the start of each source file to most effectively
convey the exclusion of warranty; and each file should have at least the
"copyright" line and a pointer to where the full notice is found.

    <one line to give the library's name and a brief idea of what it does.>
    Copyright (C) <year>  <name of author>

    This library is free software; you can redistribute it and/or
    modify it under the terms of the GNU Lesser General Public
    License as published by the Free Software Foundation; either
    version 2.1 of the License, or (at your option) any later version.

    This library is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU
    Lesser General Public License for more details.

    You should have received a copy of the GNU Lesser General Public
    License along with this library; if not, see <https://www.gnu.org/licenses/>.

Also add information on how to contact you by electronic and paper mail.

You should also get your employer (if you work as a programmer) or your
school, if any, to sign a "copyright disclaimer" for the library, if
necessary.  Here is a sample; alter the names:

  Yoyodyne, Inc., hereby disclaims all copyright interest in the
  library `Frob' (a library for tweaking knobs) written by James Random Hacker.

  <signature of Moe Ghoul>, 1 April 1990
  Moe Ghoul, President of Vice

That's all there is to it!
