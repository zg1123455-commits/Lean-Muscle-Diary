package com.fit.ai.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fit.ai.api.AiAdminApi;
import com.fit.common.crypto.CryptoService;
import com.fit.common.data.PageResult;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.kv.KvStore;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class AiAdminService implements AiAdminApi {
    private final Mappers.ProviderMapper providers;
    private final Mappers.SceneMapper scenes;
    private final Mappers.PromptMapper prompts;
    private final Mappers.CallLogMapper logs;
    private final CryptoService crypto;
    private final DeepSeekClient client;
    private final AiCache cache;
    private final KvStore kv;

    public AiAdminService(Mappers.ProviderMapper providers, Mappers.SceneMapper scenes, Mappers.PromptMapper prompts, Mappers.CallLogMapper logs,
                          CryptoService crypto, DeepSeekClient client, AiCache cache, KvStore kv) {
        this.providers = providers;
        this.scenes = scenes;
        this.prompts = prompts;
        this.logs = logs;
        this.crypto = crypto;
        this.client = client;
        this.cache = cache;
        this.kv = kv;
    }

    @Override
    public List<Provider> providers() {
        return providers.selectList(new QueryWrapper<Entities.AiProvider>().orderByAsc("id")).stream().map(this::toProvider).toList();
    }

    private Provider toProvider(Entities.AiProvider p) {
        String key = p.apiKeyEnc == null ? "" : CryptoService.mask(crypto.decrypt(p.apiKeyEnc));
        return new Provider(p.getId(), p.name, p.baseUrl, key, p.defaultModel, Boolean.TRUE.equals(p.enabled), p.timeoutMs, p.pricePerMTokens == null ? 0 : p.pricePerMTokens, p.remark);
    }

    @Override
    public Provider saveProvider(ProviderReq r) {
        if (r.name() == null || r.name().isBlank() || r.name().length() > 32) throw new BizException(ErrorCode.BAD_REQUEST, "名称 1–32 字");
        DeepSeekClient.checkTarget(r.baseUrl(), r.defaultModel());
        if (r.timeoutMs() < 1000 || r.timeoutMs() > 60000) throw new BizException(ErrorCode.OUT_OF_RANGE, "超时 1000–60000 毫秒");
        if (r.defaultModel() == null || !r.defaultModel().matches("[\\w.:/-]{1,64}")) throw new BizException(ErrorCode.BAD_REQUEST, "模型名不合法");
        Entities.AiProvider p = r.id() == null ? new Entities.AiProvider() : providers.selectById(r.id());
        if (p == null) throw BizException.of(ErrorCode.NOT_FOUND);
        p.name = r.name().strip();
        p.baseUrl = r.baseUrl().strip();
        if (r.apiKey() != null && !r.apiKey().isBlank()) p.apiKeyEnc = crypto.encrypt(r.apiKey().strip());
        p.defaultModel = r.defaultModel();
        p.enabled = r.enabled();
        p.timeoutMs = r.timeoutMs();
        p.pricePerMTokens = Math.max(0, r.pricePerMTokens());
        p.remark = r.remark();
        if (r.id() == null) providers.insert(p); else providers.updateById(p);
        cache.broadcast();
        return toProvider(p);
    }

    @Override
    public String testProvider(long id) {
        Entities.AiProvider p = providers.selectById(id);
        if (p == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (p.apiKeyEnc == null) throw new BizException(ErrorCode.BAD_REQUEST, "还没填 Key");
        long t0 = System.currentTimeMillis();
        try {
            var r = client.chat(p.baseUrl, crypto.decrypt(p.apiKeyEnc), p.defaultModel, List.of(Map.of("role", "user", "content", "回复：连接成功")), 0, 20, p.timeoutMs);
            String t = r.text() == null ? "" : r.text();
            return "成功 · " + (System.currentTimeMillis() - t0) + " ms · " + (t.length() > 50 ? t.substring(0, 50) : t);
        } catch (BizException e) {
            throw e;
        } catch (Exception e) {
            return "失败 · " + e.getClass().getSimpleName();
        }
    }

    @Override
    public List<Scene> scenes() {
        return scenes.selectList(new QueryWrapper<Entities.AiScene>().orderByAsc("code")).stream()
                .map(s -> new Scene(s.code, s.name, s.providerId, s.model, s.temperature, s.maxTokens, s.fallbackProviderId, Boolean.TRUE.equals(s.vision), s.maxInputChars, Boolean.TRUE.equals(s.enabled))).toList();
    }

    @Override
    public void saveScene(Scene s) {
        if (s.code() == null || !s.code().matches("[a-z_]{2,32}")) throw new BizException(ErrorCode.BAD_REQUEST, "场景编码不合法");
        if (s.temperature() < 0 || s.temperature() > 2) throw new BizException(ErrorCode.OUT_OF_RANGE, "temperature 0–2");
        if (s.maxTokens() < 16 || s.maxTokens() > 8192) throw new BizException(ErrorCode.OUT_OF_RANGE, "maxTokens 16–8192");
        if (s.maxInputChars() < 100 || s.maxInputChars() > 20000) throw new BizException(ErrorCode.OUT_OF_RANGE, "输入上限 100–20000 字");
        if (s.providerId() != null && providers.selectById(s.providerId()) == null) throw new BizException(ErrorCode.BAD_REQUEST, "服务商不存在");
        if (s.model() != null && !s.model().isBlank() && !DeepSeekClient.MODELS.contains(s.model())) throw new BizException(ErrorCode.BAD_REQUEST, "模型只能是 " + String.join(" / ", DeepSeekClient.MODELS));
        Entities.AiScene e = scenes.selectById(s.code());
        boolean exists = e != null;
        if (!exists) { e = new Entities.AiScene(); e.code = s.code(); }
        e.name = s.name();
        e.providerId = s.providerId();
        e.model = s.model();
        e.temperature = s.temperature();
        e.maxTokens = s.maxTokens();
        e.fallbackProviderId = s.fallbackProviderId();
        e.vision = s.vision();
        e.maxInputChars = s.maxInputChars();
        e.enabled = s.enabled();
        e.updatedAt = LocalDateTime.now();
        if (exists) scenes.updateById(e); else scenes.insert(e);
        cache.broadcast();
    }

    @Override
    public List<Prompt> prompts(String scene) {
        return prompts.selectList(new QueryWrapper<Entities.PromptTemplate>().eq("scene_code", scene).orderByDesc("version")).stream().map(AiAdminService::toPrompt).toList();
    }

    @Override
    public Prompt createPrompt(String scene, String systemPrompt, long operatorId) {
        if (scenes.selectById(scene) == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (systemPrompt == null || systemPrompt.isBlank() || systemPrompt.length() > 8000) throw new BizException(ErrorCode.BAD_REQUEST, "提示词 1–8000 字");
        Entities.PromptTemplate last = prompts.selectOne(new QueryWrapper<Entities.PromptTemplate>().eq("scene_code", scene).orderByDesc("version").last("limit 1"));
        Entities.PromptTemplate t = new Entities.PromptTemplate();
        t.sceneCode = scene;
        t.version = last == null ? 1 : last.version + 1;
        t.systemPrompt = systemPrompt;
        t.status = "draft";
        t.createdBy = operatorId;
        prompts.insert(t);
        return toPrompt(t);
    }

    /** 发布 / 回滚：把指定版本设为生效，同场景其他生效版本归档 */
    @Override
    @Transactional
    public void publishPrompt(long promptId) {
        Entities.PromptTemplate t = prompts.selectById(promptId);
        if (t == null) throw BizException.of(ErrorCode.NOT_FOUND);
        Entities.PromptTemplate patch = new Entities.PromptTemplate();
        patch.status = "archived";
        prompts.update(patch, new QueryWrapper<Entities.PromptTemplate>().eq("scene_code", t.sceneCode).eq("status", "active"));
        t.status = "active";
        prompts.updateById(t);
        cache.broadcast();
    }

    @Override
    public PageResult<CallLog> logs(int page, int size, String scene, Long userId, Boolean success) {
        QueryWrapper<Entities.AiCallLog> q = new QueryWrapper<Entities.AiCallLog>().orderByDesc("id");
        if (scene != null && !scene.isBlank()) q.eq("scene", scene);
        if (userId != null) q.eq("user_id", userId);
        if (success != null) q.eq("success", success);
        Page<Entities.AiCallLog> p = logs.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(l -> new CallLog(l.id, l.userId, l.scene, l.providerId, l.model, l.promptTokens, l.completionTokens,
                l.latencyMs, Boolean.TRUE.equals(l.success), l.error, l.createdAt)).toList());
    }

    @Override
    public Map<String, Object> todayStats() {
        LocalDateTime from = LocalDate.now().atStartOfDay();
        long total = logs.selectCount(new QueryWrapper<Entities.AiCallLog>().ge("created_at", from));
        long fail = logs.selectCount(new QueryWrapper<Entities.AiCallLog>().ge("created_at", from).eq("success", false));
        String tok = kv.get("ai:tok:" + LocalDate.now());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("calls", total);
        m.put("failures", fail);
        m.put("failureRate", total == 0 ? 0 : Math.round(fail * 1000.0 / total) / 10.0);
        m.put("tokens", tok == null ? 0 : Long.parseLong(tok));
        return m;
    }

    private static Prompt toPrompt(Entities.PromptTemplate t) {
        return new Prompt(t.getId(), t.sceneCode, t.version, t.systemPrompt, t.status, t.getCreatedAt());
    }
}
