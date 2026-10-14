package com.fit.ai.internal;

import com.fit.common.crypto.CryptoService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * 启动时把环境变量 DEEPSEEK_API_KEY 加密写入默认服务商（id=1）并启用。
 * Key 只在部署平台的环境变量和数据库（AES-GCM 密文）里，不进代码仓库、不进日志。
 * 没设环境变量时不动数据库，可在后台手动填写。
 */
@Component
public class DeepSeekKeyInit {
    private static final Logger log = LoggerFactory.getLogger(DeepSeekKeyInit.class);
    private final Mappers.ProviderMapper providers;
    private final CryptoService crypto;
    private final AiCache cache;
    private final String key;

    public DeepSeekKeyInit(Mappers.ProviderMapper providers, CryptoService crypto, AiCache cache, @Value("${fit.ai.deepseek-key:}") String key) {
        this.providers = providers;
        this.crypto = crypto;
        this.cache = cache;
        this.key = key == null ? "" : key.strip();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void init() {
        if (key.isEmpty()) return;
        Entities.AiProvider p = providers.selectById(1L);
        if (p == null) { log.warn("默认 DeepSeek 服务商不存在，跳过写入 Key"); return; }
        boolean same = p.apiKeyEnc != null && key.equals(crypto.decrypt(p.apiKeyEnc));
        if (same && Boolean.TRUE.equals(p.enabled)) return;
        p.apiKeyEnc = crypto.encrypt(key);
        p.enabled = true;
        providers.updateById(p);
        cache.broadcast();
        log.info("已从环境变量写入 DeepSeek Key（{}）并启用", CryptoService.mask(key));
    }
}
