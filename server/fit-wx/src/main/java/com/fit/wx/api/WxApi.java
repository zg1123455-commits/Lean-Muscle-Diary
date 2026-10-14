package com.fit.wx.api;

/** 微信开放接口。业务模块只依赖这个接口，测试和本地开发可用模拟实现。 */
public interface WxApi {
    /** code2session：小程序 wx.login 拿到的 code 换 openid */
    Session code2Session(String code);

    /** 文本内容安全（msgSecCheck v2）。scene：1 资料 2 评论 3 论坛 4 社交日志 */
    boolean textSafe(String openid, String content, int scene);

    record Session(String openid, String unionid) {}
}
