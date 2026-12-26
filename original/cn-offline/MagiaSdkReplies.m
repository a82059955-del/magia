// MagiaSdkReplies：SDK 假信封（协议层与 h2c 服务端共用）。
// 结构依据：/tmp/sdkdig 报告（二进制解析代码逆向）。
#import <Foundation/Foundation.h>

// 安卓同款早答路由（CNOfflineEarly.java 的语义）：
// 启动门 = getDomainPath → 200 {"resultCode":"success"}；resume/check → 200/409
NSString *magiaEarlyReply(NSString *path) {
    if ([path hasSuffix:@"/magica/api/system/native/getDomainPath"]) {
        return @"{\"resultCode\":\"success\"}";
    }
    if ([path hasSuffix:@"/magica/api/quest/native/resume/check"]) {
        return @"{\"resultCode\":\"success\"}";
    }
    return nil;
}

NSString *magiaFakeSdkReplyImpl(NSString *path) {
    if ([path isEqualToString:@"/api/agreement/config"]) {
        return @"{\"code\":0,\"message\":\"success\",\"requestID\":\"0\",\"timestamp\":0,"
               @"\"data\":{\"agreementTitle\":\"用户协议\",\"agreementVersion\":\"1.0.0\","
               @"\"agreementLink\":\"https://gameinfoc.biligame.net/h5/agreement.html\","
               @"\"agreementSwitch\":\"1\",\"updateTipsSwitch\":\"1\","
               @"\"agreementMode\":false,\"updateMode\":false,"
               @"\"updateTipsLink\":\"\",\"cpUserTermsLink\":\"\",\"cpPrivacyLink\":\"\"}}";
    }
    if ([path isEqualToString:@"/api/client/verify_channel"]) {
        return @"{\"code\":\"0\",\"msg\":\"success\",\"request_id\":\"0\",\"timestamp\":0,\"data\":{}}";
    }
    if ([path isEqualToString:@"/api/external/config/v3"]) {
        return @"{\"code\":\"0\",\"message\":\"success\",\"requestId\":\"0\",\"timestamp\":\"0\","
               @"\"configWaterMark\":\"1\",\"configDNS\":\"1\",\"configIosHTTPS\":\"0\","
               @"\"httpList\":\"\",\"httpsList\":\"https://line1-sdk-app-api.biligame.net\","
               @"\"configLoginHTTP\":\"\",\"configLoginHTTPS\":\"https://passport.biligame.com\","
               @"\"configGameinfoc\":\"https://gameinfoc.biligame.net\","
               @"\"configPayHTTP\":\"\",\"configPayHTTPS\":\"https://pay.biligame.com\","
               @"\"configRegHTTPSList\":\"\",\"configRegHTTPList\":\"\","
               @"\"configRealname\":\"1\",\"configLoginRealname\":\"1\","
               @"\"configTouristRegister\":\"0\",\"configNamepwdRegister\":\"0\","
               @"\"authContent\":\"\",\"configAppleLoginSwitch\":\"1\","
               @"\"cooperationMode\":\"1\",\"agreementMode\":\"1\","
               @"\"effectiveAgreementVersion\":\"\",\"loginOption\":\"0\","
               @"\"liveStreamSwitch\":false}";
    }
    if ([path isEqualToString:@"/api/client/country.list"]) {
        // 真实格式（设备日志捕获的真响应）：id/cname/country_id + ts
        return @"{\"ts\":1798299907,\"code\":0,"
               @"\"list\":[{\"id\":1,\"cname\":\"中国大陆\",\"country_id\":\"86\"},"
               @"{\"id\":5,\"cname\":\"中国香港特别行政区\",\"country_id\":\"852\"},"
               @"{\"id\":2,\"cname\":\"中国澳门特别行政区\",\"country_id\":\"853\"},"
               @"{\"id\":3,\"cname\":\"中国台湾\",\"country_id\":\"886\"}]}";
    }
    if ([path hasPrefix:@"/api/client/share"]) {
        return @"{\"requestID\":\"0\",\"timestamp\":\"0\",\"shareTitle\":\"分享\","
               @"\"shareCancelContent\":\"\",\"channelSeq\":\"qq|weixin|weibo|apple\","
               @"\"serverMessage\":\"success\"}";
    }
    if ([path isEqualToString:@"/api/config/init"]) {
        return @"{\"code\":0,\"message\":\"success\",\"ts\":0,"
               @"\"data\":{\"floatConfig\":{\"modules\":[],\"guideDisplayNum\":0,\"state\":0},"
               @"\"contacts\":[],"
               @"\"liveConfig\":{\"areaID\":\"0\",\"guideDisplayNum\":0,"
               @"\"biliAppDownloadUrl\":\"\",\"state\":0}}}";
    }
    if ([path isEqualToString:@"/api/client/activate"]) {
        return @"{\"code\":0,\"message\":\"success\",\"requestId\":\"0\",\"timestamp\":\"0\"}";
    }
    if ([path hasPrefix:@"/api/client/session.renew"]) {
        return @"{\"code\":0,\"message\":\"success\","
               @"\"uid\":\"1000001\","
               @"\"access_key\":\"offline-fake-access-key-0123456789abcdef\","
               @"\"expires\":\"4102444800\","
               @"\"limit_alert_status\":false,\"limit_alert_message\":\"\"}";
    }
    if ([path isEqualToString:@"/api/client/user.info"]) {
        // 登录后第一个请求：BLAuth 字段族（mid/access_key 与注入同源）
        return @"{\"code\":0,\"message\":\"success\","
               @"\"mid\":\"1000001\",\"access_key\":\"offline-fake-access-key-0123456789abcdef\","
               @"\"expires\":\"4102444800\",\"nickname\":\"离线玩家\","
               @"\"avatar\":\"\",\"bigAvatar\":\"\"}";
    }
    if ([path isEqualToString:@"/api/client/notify.zone"] || [path isEqualToString:@"/api/client/createrole"]) {
        return @"{\"code\":0,\"message\":\"success\",\"requestId\":\"0\",\"timestamp\":\"0\"}";
    }
    if ([path hasPrefix:@"/collector/api/report"]) {
        return @"{\"code\":0}";
    }
    return nil;
}

NSString *magiaFakeSdkReply(NSString *path) {
    return magiaFakeSdkReplyImpl(path);
}
