package com.fit.ai.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fit.user.api.UserApi;
import com.fit.common.kv.KvStore;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/** 场景、服务商、生效提示词的进程内缓存；后台修改后经 Redis 广播让所有实例立即失效。 */
@Component
public class AiCache {
    static final String CHANNEL = "ai:changed";
    private record Entry(Object v, long at) {}
    private final Map<String, Entry> m = new ConcurrentHashMap<>();
    private final Mappers.SceneMapper scenes;
    private final Mappers.ProviderMapper providers;
    private final Mappers.PromptMapper prompts;
    private final UserApi users;
    private final KvStore kv;

    public AiCache(Mappers.SceneMapper scenes, Mappers.ProviderMapper providers, Mappers.PromptMapper prompts, UserApi users, KvStore kv) {
        this.scenes = scenes;
        this.providers = providers;
        this.prompts = prompts;
        this.users = users;
        this.kv = kv;
        kv.subscribe(CHANNEL, msg -> m.clear());
    }

    @SuppressWarnings("unchecked")
    private <T> T get(String k, long ttlMs, Supplier<T> load) {
        Entry e = m.get(k);
        if (e != null && System.currentTimeMillis() - e.at < ttlMs) return (T) e.v;
        T v = load.get();
        if (v != null) m.put(k, new Entry(v, System.currentTimeMillis()));
        return v;
    }

    public Entities.AiScene scene(String code) {
        if (code == null || !code.matches("[a-z_]{2,32}")) return null;
        return get("s:" + code, 60_000, () -> scenes.selectById(code));
    }

    public Entities.AiProvider provider(long id) {
        return get("p:" + id, 60_000, () -> providers.selectById(id));
    }

    public String activePrompt(String scene) {
        return get("t:" + scene, 60_000, () -> {
            Entities.PromptTemplate t = prompts.selectOne(new QueryWrapper<Entities.PromptTemplate>().eq("scene_code", scene).eq("status", "active").last("limit 1"));
            return t == null ? "" : t.systemPrompt;
        });
    }

    public String openid(long uid) {
        return get("u:" + uid, 600_000, () -> users.openidOf(uid));
    }

    public void broadcast() {
        m.clear();
        kv.publish(CHANNEL, "1");
    }

}
