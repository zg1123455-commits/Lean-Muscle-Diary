package com.fit.file.internal;

import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.util.List;
import java.util.Map;

/**
 * 微信云托管对象存储。小程序用 wx.cloud.uploadFile 直传，服务端通过云托管「开放接口服务」（容器内免 access_token）
 * 调用 tcb/batchdownloadfile、tcb/batchdeletefile 读取和删除。
 * 需要在云托管控制台开启「开放接口服务」，并在「微信令牌权限配置」里加入这两个接口。
 */
@Component
@ConditionalOnProperty(name = "fit.storage", havingValue = "tcb")
public class TcbStorage implements ObjectStorage {
    private static final Logger log = LoggerFactory.getLogger(TcbStorage.class);
    private final String env;
    private final RestClient api;
    private final RestClient dl;

    public TcbStorage(@Value("${fit.tcb.env}") String env, @Value("${fit.tcb.open-api:http://api.weixin.qq.com}") String openApi) {
        if (env == null || env.isBlank()) throw new IllegalStateException("fit.tcb.env 未配置（云托管环境 ID）");
        this.env = env;
        SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
        f.setConnectTimeout(3000);
        f.setReadTimeout(15000);
        this.api = RestClient.builder().baseUrl(openApi).requestFactory(f).build();
        this.dl = RestClient.builder().requestFactory(f).build();
    }

    String tempUrl(String fileId, int maxAgeSec) {
        JsonNode j = api.post().uri("/tcb/batchdownloadfile").contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("env", env, "file_list", List.of(Map.of("fileid", fileId, "max_age", maxAgeSec)))).retrieve().body(JsonNode.class);
        JsonNode f = j == null ? null : j.path("file_list").path(0);
        if (j == null || j.path("errcode").asInt(-1) != 0 || f == null || f.path("status").asInt(-1) != 0) {
            log.warn("云存储取下载地址失败 errcode={} status={}", j == null ? null : j.path("errcode").asInt(), f == null ? null : f.path("status").asInt());
            throw new IllegalStateException("云存储文件不存在或无权访问");
        }
        return f.path("download_url").asText();
    }

    @Override
    public void put(String key, byte[] data, String contentType) {
        throw new UnsupportedOperationException("云托管存储由小程序直传");
    }

    @Override
    public byte[] get(String fileId) {
        byte[] b = dl.get().uri(URI.create(tempUrl(fileId, 300))).retrieve().body(byte[].class);
        return b == null ? new byte[0] : b;
    }

    @Override
    public String signedUrl(String fileId) {
        return tempUrl(fileId, 600);
    }

    @Override
    public void remove(String fileId) {
        try {
            api.post().uri("/tcb/batchdeletefile").contentType(MediaType.APPLICATION_JSON).body(Map.of("env", env, "fileid_list", List.of(fileId))).retrieve().toBodilessEntity();
        } catch (Exception e) {
            log.warn("云存储删除失败: {}", e.getClass().getSimpleName());
        }
    }

    @Override
    public boolean clientUpload() {
        return true;
    }

    public String env() {
        return env;
    }
}
