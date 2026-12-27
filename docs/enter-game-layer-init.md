# EnterGameLayer::init 初始化链完整分析

> 函数：`EnterGameLayer::init`（0x1000e158c，约 0x574 字节，61 个调用）
> 依据：/tmp/cnipa/MagiaCN 反汇编逐条还原（地址 + 符号全列）

## 阶段一：UrlConfig 重置（0x1000e15d0–0x1000e15e4）

| 地址 | 调用 | 含义 |
|---|---|---|
| 0x1000e15c0 | cocos2d::Layer::init | 基类初始化 |
| 0x1000e15d0 | UrlConfig::UrlConfig | URL 配置对象构造 |
| 0x1000e15d8 | UrlConfig::resetConfig | **重置 URL 配置** |
| 0x1000e15e4 | UrlConfig::~UrlConfig | 临时对象析构 |

## 阶段二：字符串流拼装（0x1000e15f4–0x1000e16f4）

多个 dyld stub（未解析的 ObjC 调用）+ `basic_stringbuf::str` + 字符串释放——构造一段字符串（疑似请求的查询参数/UA）。

## 阶段三：读取 GameConfig 拼请求参数（0x1000e1708–0x1000e18f4）

| 地址 | 调用 | 含义 |
|---|---|---|
| 0x1000e1714 | GameConfig::getInstance | 配置单例 |
| 0x1000e171c | **GameConfig::getFirstUrl** | 首个 URL（**base 域来源**） |
| 0x1000e17c0 | GameConfig::getProductType | 产品类型 |
| 0x1000e17fc | GameConfig::getPlatform | 平台 |
| 0x1000e1838 | GameConfig::getGameVersion | 游戏版本 |
| 0x1000e1888 | GameConfig::getGameId | 游戏 ID |

中间穿插大量 `put_character_sequence`（ostream 拼串）——**把以上配置值拼进字符串**。

## 阶段四：HTTP/2 会话与请求（0x1000e18f4–0x1000e1a48）★关键

| 地址 | 调用 | 含义 |
|---|---|---|
| 0x1000e1904 | http2::Http2Request::Http2Request | 创建请求对象 |
| 0x1000e1920 | Http2Request::setHeaders | 设请求头 |
| 0x1000e1938 | Http2Session::setURI | 设 URI |
| 0x1000e1944 | Http2Session::setDomainType | 设域类型 |
| 0x1000e1950 | Http2Session::setDomain | 设域名 |
| 0x1000e195c | Http2Session::addRequest | 挂请求 |
| 0x1000e19a0 | Http2Session::addResponseCallback | 响应回调 |
| 0x1000e1a0c | Http2Session::addErrorCallback | 错误回调 |
| 0x1000e1a38 | Http2SessionManager::getInstance | 会话管理器单例 |
| 0x1000e1a40 | **Http2SessionManager::connect** | **发起连接（getDomainPath 请求发出点）** |

## 阶段五：场景管理（0x1000e1a48–0x1000e1aec）

Ref 创建、SceneLayerManager::getInstance 及收尾——挂载本层。

---

## 结论

1. **游戏本该在此层尾部发出首个原生 HTTP/2 请求**（connect → getDomainPath → 我们的重定向 + h2c 应接管）。
2. **真机观察器全程零 connect/getaddrinfo 记录** → 初始化在到达阶段四的 connect 之前就停住了。
3. 最可疑的停点 = **阶段三**（GameConfig 的 getter + 拼串）——尤其是 `getFirstUrl`（读加密 GameConfig.json 的首 URL）。
4. 若阶段三能过、问题在更早，则停点退到阶段一/二（UrlConfig 重置或字符串拼装）。
