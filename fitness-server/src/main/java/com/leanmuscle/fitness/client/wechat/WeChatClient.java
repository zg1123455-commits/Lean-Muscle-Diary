package com.leanmuscle.fitness.client.wechat;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.config.properties.WeChatProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.Map;

/**
 * 微信服务端接口（api.weixin.qq.com）：
 * - code2Session：小程序 wx.login 的 code 换 openid
 * - textSafe：文本内容安全检测（msgSecCheck v2）
 * access_token 用 stable_token 接口获取，缓存在 Redis，多实例共用。
 * 注意：jscode2session 返回 JSON 但 Content-Type 是 text/plain，所以统一按字符串读再自己解析。
 */
@Slf4j
@Component
public class WeChatClient {
    private static final String TOKEN_KEY = "wx:access_token";
    private static final ObjectMapper JSON = new ObjectMapper();
    /** 本地模拟模式下固定的开发账号 openid */
    public static final String MOCK_OPENID = "mock_local_dev_user";

    private final WeChatProperties props;
    private final KvStore kv;
    private final RestClient http;

    public record Session(String openid, String unionid) {}

    public WeChatClient(WeChatProperties props, KvStore kv) {
        this.props = props;
        this.kv = kv;
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(3000);
        f.setReadTimeout(5000);
        this.http = RestClient.builder().baseUrl("https://api.weixin.qq.com").requestFactory(f).build();
    }

    public Session code2Session(String code) {
        if (code == null || !code.matches("[A-Za-z0-9_-]{6,128}")) throw BizException.of(ErrorCode.WX_LOGIN);
        if (props.mock()) return new Session(MOCK_OPENID, null);
        JsonNode j;
        try {
            j = parse(http.get().uri(u -> u.path("/sns/jscode2session").queryParam("appid", props.appid()).queryParam("secret", props.secret())
                    .queryParam("js_code", code).queryParam("grant_type", "authorization_code").build()).retrieve().body(String.class));
        } catch (RuntimeException e) {
            log.warn("code2session 调用失败: {}", e.getClass().getSimpleName());
            throw BizException.of(ErrorCode.WX_LOGIN);
        }
        if (j == null || !j.hasNonNull("openid")) {
            log.warn("code2session 失败 errcode={}", j == null ? null : j.path("errcode").asInt());
            throw BizException.of(ErrorCode.WX_LOGIN);
        }
        return new Session(j.get("openid").asText(), j.hasNonNull("unionid") ? j.get("unionid").asText() : null);
    }

    /** 手机号快速验证：getPhoneNumber 返回的 code 换手机号（不带区号的纯号码） */
    public String phoneNumber(String code) {
        if (code == null || !code.matches("[A-Za-z0-9_-]{6,256}")) throw BizException.of(ErrorCode.WX_PHONE);
        if (props.mock()) return "13800000000";
        JsonNode j;
        try {
            j = parse(http.post().uri(u -> u.path("/wxa/business/getuserphonenumber").queryParam("access_token", accessToken()).build())
                    .contentType(MediaType.APPLICATION_JSON).body(Map.of("code", code)).retrieve().body(String.class));
        } catch (RuntimeException e) {
            log.warn("getuserphonenumber 调用失败: {}", e.getClass().getSimpleName());
            throw BizException.of(ErrorCode.WX_PHONE);
        }
        String phone = j == null ? "" : j.path("phone_info").path("purePhoneNumber").asText("");
        if (phone.isBlank()) {
            log.warn("getuserphonenumber 失败 errcode={}", j == null ? null : j.path("errcode").asInt());
            throw BizException.of(ErrorCode.WX_PHONE);
        }
        return phone;
    }

    /** 文本是否安全。scene：1 资料 2 评论 3 论坛 4 社交日志。接口故障时放行（AI 输出另有过滤兜底） */
    public boolean textSafe(String openid, String content, int scene) {
        if (props.mock() || content == null || content.isBlank()) return true;
        try {
            String r = http.post().uri(u -> u.path("/wxa/msg_sec_check").queryParam("access_token", accessToken()).build())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("openid", openid, "scene", scene, "version", 2, "content", content))
                    .retrieve().body(String.class);
            JsonNode j = parse(r);
            if (j == null || j.path("errcode").asInt(-1) != 0) {
                log.warn("内容安全接口异常 errcode={}", j == null ? null : j.path("errcode").asInt());
                return true;
            }
            return "pass".equals(j.path("result").path("suggest").asText());
        } catch (Exception e) {
            log.warn("内容安全接口调用失败: {}", e.getClass().getSimpleName());
            return true;
        }
    }

    /** stable_token：缓存到过期前 5 分钟 */
    private String accessToken() {
        String t = kv.get(TOKEN_KEY);
        if (t != null) return t;
        JsonNode j = parse(http.post().uri("/cgi-bin/stable_token").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("grant_type", "client_credential", "appid", props.appid(), "secret", props.secret()))
                .retrieve().body(String.class));
        if (j == null || !j.hasNonNull("access_token")) throw new IllegalStateException("获取 access_token 失败");
        t = j.get("access_token").asText();
        kv.set(TOKEN_KEY, t, Duration.ofSeconds(Math.max(60, j.path("expires_in").asLong(7200) - 300)));
        return t;
    }

    private static JsonNode parse(String body) {
        if (body == null || body.isBlank()) return null;
        try {
            return JSON.readTree(body);
        } catch (JsonProcessingException e) {
            return null;
        }
    }
}
