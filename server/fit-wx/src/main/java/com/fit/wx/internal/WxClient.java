package com.fit.wx.internal;

import com.fasterxml.jackson.databind.JsonNode;
import com.fit.common.crypto.Hash;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.wx.api.WxApi;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import com.fit.common.kv.KvStore;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.Map;

@Service
@EnableConfigurationProperties(WxProperties.class)
public class WxClient implements WxApi {
    private static final Logger log = LoggerFactory.getLogger(WxClient.class);
    private static final String TOKEN_KEY = "wx:access_token";
    private final WxProperties props;
    private final KvStore kv;
    private final RestClient http;

    public WxClient(WxProperties props, KvStore kv) {
        this.props = props;
        this.kv = kv;
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(3000);
        f.setReadTimeout(5000);
        this.http = RestClient.builder().baseUrl("https://api.weixin.qq.com").requestFactory(f).build();
    }

    @Override
    public Session code2Session(String code) {
        if (code == null || !code.matches("[A-Za-z0-9_-]{6,128}")) throw BizException.of(ErrorCode.WX_LOGIN);
        if (props.mock()) return new Session("mock_" + Hash.sha256Hex(code).substring(0, 24), null);
        JsonNode j = http.get().uri(u -> u.path("/sns/jscode2session").queryParam("appid", props.appid()).queryParam("secret", props.secret())
                .queryParam("js_code", code).queryParam("grant_type", "authorization_code").build()).retrieve().body(JsonNode.class);
        if (j == null || !j.hasNonNull("openid")) {
            log.warn("code2session 失败 errcode={}", j == null ? null : j.path("errcode").asInt());
            throw BizException.of(ErrorCode.WX_LOGIN);
        }
        return new Session(j.get("openid").asText(), j.hasNonNull("unionid") ? j.get("unionid").asText() : null);
    }

    @Override
    public boolean textSafe(String openid, String content, int scene) {
        if (props.mock() || content == null || content.isBlank()) return true;
        try {
            JsonNode j = http.post().uri(u -> u.path("/wxa/msg_sec_check").queryParam("access_token", accessToken()).build())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("openid", openid, "scene", scene, "version", 2, "content", content))
                    .retrieve().body(JsonNode.class);
            if (j == null || j.path("errcode").asInt(-1) != 0) {
                log.warn("内容安全接口异常 errcode={}", j == null ? null : j.path("errcode").asInt());
                return true; // 接口故障时放行，避免影响正常使用；结果另有 AI 输出过滤兜底
            }
            return "pass".equals(j.path("result").path("suggest").asText());
        } catch (Exception e) {
            log.warn("内容安全接口调用失败: {}", e.getClass().getSimpleName());
            return true;
        }
    }

    /** stable_token：多实例共享同一个 access_token，缓存到过期前 5 分钟 */
    private String accessToken() {
        String t = kv.get(TOKEN_KEY);
        if (t != null) return t;
        JsonNode j = http.post().uri("/cgi-bin/stable_token").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("grant_type", "client_credential", "appid", props.appid(), "secret", props.secret()))
                .retrieve().body(JsonNode.class);
        if (j == null || !j.hasNonNull("access_token")) throw new IllegalStateException("获取 access_token 失败");
        t = j.get("access_token").asText();
        kv.set(TOKEN_KEY, t, Duration.ofSeconds(Math.max(60, j.path("expires_in").asLong(7200) - 300)));
        return t;
    }
}
