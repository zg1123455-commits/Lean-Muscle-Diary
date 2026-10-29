package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.leanmuscle.fitness.client.deepseek.DeepSeekClient;
import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.cache.LocalCache;
import com.leanmuscle.fitness.common.crypto.CryptoService;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.AiProviderDTO;
import com.leanmuscle.fitness.dto.admin.AiSceneDTO;
import com.leanmuscle.fitness.entity.AiCallLog;
import com.leanmuscle.fitness.entity.AiProvider;
import com.leanmuscle.fitness.entity.AiScene;
import com.leanmuscle.fitness.entity.PromptTemplate;
import com.leanmuscle.fitness.mapper.AiCallLogMapper;
import com.leanmuscle.fitness.mapper.AiProviderMapper;
import com.leanmuscle.fitness.mapper.AiSceneMapper;
import com.leanmuscle.fitness.mapper.PromptTemplateMapper;
import com.leanmuscle.fitness.service.AiConfigService;
import com.leanmuscle.fitness.vo.admin.AiCallLogVO;
import com.leanmuscle.fitness.vo.admin.AiProviderVO;
import com.leanmuscle.fitness.vo.admin.AiStatsVO;
import com.leanmuscle.fitness.vo.admin.PromptVO;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Service
public class AiConfigServiceImpl implements AiConfigService {
    /** 默认 DeepSeek 服务商的 ID（初始化脚本写入） */
    private static final long DEFAULT_PROVIDER_ID = 1L;

    private final AiProviderMapper providerMapper;
    private final AiSceneMapper sceneMapper;
    private final PromptTemplateMapper promptMapper;
    private final AiCallLogMapper callLogMapper;
    private final CryptoService crypto;
    private final DeepSeekClient deepSeekClient;
    private final KvStore kv;
    private final LocalCache cache;
    private final String envDeepSeekKey;

    public AiConfigServiceImpl(AiProviderMapper providerMapper, AiSceneMapper sceneMapper, PromptTemplateMapper promptMapper, AiCallLogMapper callLogMapper,
                               CryptoService crypto, DeepSeekClient deepSeekClient, KvStore kv, @Value("${fitness.ai.deepseek-key:}") String envDeepSeekKey) {
        this.providerMapper = providerMapper;
        this.sceneMapper = sceneMapper;
        this.promptMapper = promptMapper;
        this.callLogMapper = callLogMapper;
        this.crypto = crypto;
        this.deepSeekClient = deepSeekClient;
        this.kv = kv;
        this.cache = new LocalCache(kv, "ai:changed", 60_000);
        this.envDeepSeekKey = envDeepSeekKey == null ? "" : envDeepSeekKey.strip();
    }

    /**
     * 启动时把环境变量 DEEPSEEK_API_KEY 加密写入默认服务商并启用。
     * Key 只在服务器环境变量和数据库（AES-GCM 密文）里，不进代码仓库、不进日志；没设环境变量时不动数据库，可在后台填写。
     */
    @EventListener(ApplicationReadyEvent.class)
    public void initDeepSeekKeyFromEnv() {
        if (envDeepSeekKey.isEmpty()) return;
        AiProvider p = providerMapper.selectById(DEFAULT_PROVIDER_ID);
        if (p == null) {
            log.warn("默认 DeepSeek 服务商不存在，跳过写入 Key");
            return;
        }
        boolean same = p.getApiKeyEnc() != null && envDeepSeekKey.equals(crypto.decrypt(p.getApiKeyEnc()));
        if (same && Boolean.TRUE.equals(p.getEnabled())) return;
        p.setApiKeyEnc(crypto.encrypt(envDeepSeekKey));
        p.setEnabled(true);
        providerMapper.updateById(p);
        cache.invalidateAll();
        log.info("已从环境变量写入 DeepSeek Key（{}）并启用", CryptoService.mask(envDeepSeekKey));
    }

    // ── 缓存读取 ──

    @Override
    public AiScene getScene(String code) {
        if (code == null || !code.matches("[a-z_]{2,32}")) return null;
        return cache.get("s:" + code, () -> sceneMapper.selectById(code));
    }

    @Override
    public AiProvider getProvider(long id) {
        return cache.get("p:" + id, () -> providerMapper.selectById(id));
    }

    @Override
    public String getActivePrompt(String scene) {
        return cache.get("t:" + scene, () -> Optional.ofNullable(promptMapper.selectOne(new LambdaQueryWrapper<PromptTemplate>()
                .eq(PromptTemplate::getSceneCode, scene).eq(PromptTemplate::getStatus, "active").last("limit 1")))
                .map(PromptTemplate::getSystemPrompt).orElse(""));
    }

    // ── 服务商 ──

    @Override
    public List<AiProviderVO> listProviders() {
        return providerMapper.selectList(new LambdaQueryWrapper<AiProvider>().orderByAsc(AiProvider::getId)).stream().map(this::toVO).toList();
    }

    @Override
    public AiProviderVO saveProvider(AiProviderDTO dto) {
        if (dto.getName() == null || dto.getName().isBlank() || dto.getName().length() > 32) throw new BizException(ErrorCode.BAD_REQUEST, "名称 1–32 字");
        DeepSeekClient.checkTarget(dto.getBaseUrl(), dto.getDefaultModel());
        if (dto.getTimeoutMs() < 1000 || dto.getTimeoutMs() > 60000) throw new BizException(ErrorCode.OUT_OF_RANGE, "超时 1000–60000 毫秒");
        if (dto.getDefaultModel() == null || !dto.getDefaultModel().matches("[\\w.:/-]{1,64}")) throw new BizException(ErrorCode.BAD_REQUEST, "模型名不合法");
        AiProvider p = dto.getId() == null ? new AiProvider() : providerMapper.selectById(dto.getId());
        if (p == null) throw BizException.of(ErrorCode.NOT_FOUND);
        p.setName(dto.getName().strip());
        p.setBaseUrl(dto.getBaseUrl().strip());
        if (dto.getApiKey() != null && !dto.getApiKey().isBlank()) p.setApiKeyEnc(crypto.encrypt(dto.getApiKey().strip()));
        p.setDefaultModel(dto.getDefaultModel());
        p.setEnabled(dto.isEnabled());
        p.setTimeoutMs(dto.getTimeoutMs());
        p.setPricePerMTokens(Math.max(0, dto.getPricePerMTokens()));
        p.setRemark(dto.getRemark());
        if (dto.getId() == null) providerMapper.insert(p);
        else providerMapper.updateById(p);
        cache.invalidateAll();
        return toVO(p);
    }

    @Override
    public String testProvider(long id) {
        AiProvider p = providerMapper.selectById(id);
        if (p == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (p.getApiKeyEnc() == null) throw new BizException(ErrorCode.BAD_REQUEST, "还没填 Key");
        long t0 = System.currentTimeMillis();
        try {
            var r = deepSeekClient.chat(p.getBaseUrl(), crypto.decrypt(p.getApiKeyEnc()), p.getDefaultModel(),
                    List.of(Map.of("role", "user", "content", "回复：连接成功")), 0, 20, p.getTimeoutMs(), false);
            String t = r.text() == null ? "" : r.text();
            return "成功 · " + (System.currentTimeMillis() - t0) + " ms · " + (t.length() > 50 ? t.substring(0, 50) : t);
        } catch (BizException e) {
            throw e;
        } catch (Exception e) {
            return "失败 · " + e.getClass().getSimpleName();
        }
    }

    // ── 场景 ──

    @Override
    public List<AiSceneDTO> listScenes() {
        return sceneMapper.selectList(new LambdaQueryWrapper<AiScene>().orderByAsc(AiScene::getCode)).stream()
                .map(s -> new AiSceneDTO(s.getCode(), s.getName(), s.getProviderId(), s.getModel(), s.getTemperature(), s.getMaxTokens(),
                        s.getFallbackProviderId(), Boolean.TRUE.equals(s.getVision()), s.getMaxInputChars(), Boolean.TRUE.equals(s.getEnabled()))).toList();
    }

    @Override
    public void saveScene(AiSceneDTO dto) {
        if (dto.getCode() == null || !dto.getCode().matches("[a-z_]{2,32}")) throw new BizException(ErrorCode.BAD_REQUEST, "场景编码不合法");
        if (dto.getTemperature() < 0 || dto.getTemperature() > 2) throw new BizException(ErrorCode.OUT_OF_RANGE, "temperature 0–2");
        if (dto.getMaxTokens() < 16 || dto.getMaxTokens() > 8192) throw new BizException(ErrorCode.OUT_OF_RANGE, "maxTokens 16–8192");
        if (dto.getMaxInputChars() < 100 || dto.getMaxInputChars() > 20000) throw new BizException(ErrorCode.OUT_OF_RANGE, "输入上限 100–20000 字");
        if (dto.getProviderId() != null && providerMapper.selectById(dto.getProviderId()) == null) throw new BizException(ErrorCode.BAD_REQUEST, "服务商不存在");
        if (dto.getModel() != null && !dto.getModel().isBlank() && !DeepSeekClient.MODELS.contains(dto.getModel()))
            throw new BizException(ErrorCode.BAD_REQUEST, "模型只能是 " + String.join(" / ", DeepSeekClient.MODELS));
        AiScene e = new AiScene();
        e.setCode(dto.getCode());
        e.setName(dto.getName());
        e.setProviderId(dto.getProviderId());
        e.setModel(dto.getModel());
        e.setTemperature(dto.getTemperature());
        e.setMaxTokens(dto.getMaxTokens());
        e.setFallbackProviderId(dto.getFallbackProviderId());
        e.setVision(dto.isVision());
        e.setMaxInputChars(dto.getMaxInputChars());
        e.setEnabled(dto.isEnabled());
        e.setUpdatedAt(LocalDateTime.now());
        if (sceneMapper.selectById(dto.getCode()) == null) {
            sceneMapper.insert(e);
        } else {
            // 服务商、模型可以清空；updateById 会跳过 null 字段，所以逐列显式更新
            sceneMapper.update(null, new LambdaUpdateWrapper<AiScene>().eq(AiScene::getCode, e.getCode())
                    .set(AiScene::getName, e.getName()).set(AiScene::getProviderId, e.getProviderId()).set(AiScene::getModel, e.getModel())
                    .set(AiScene::getTemperature, e.getTemperature()).set(AiScene::getMaxTokens, e.getMaxTokens())
                    .set(AiScene::getFallbackProviderId, e.getFallbackProviderId()).set(AiScene::getVision, e.getVision())
                    .set(AiScene::getMaxInputChars, e.getMaxInputChars()).set(AiScene::getEnabled, e.getEnabled()).set(AiScene::getUpdatedAt, e.getUpdatedAt()));
        }
        cache.invalidateAll();
    }

    // ── 提示词 ──

    @Override
    public List<PromptVO> listPrompts(String scene) {
        return promptMapper.selectList(new LambdaQueryWrapper<PromptTemplate>().eq(PromptTemplate::getSceneCode, scene).orderByDesc(PromptTemplate::getVersion))
                .stream().map(AiConfigServiceImpl::toVO).toList();
    }

    @Override
    public PromptVO createPrompt(String scene, String systemPrompt, long operatorId) {
        if (sceneMapper.selectById(scene) == null) throw BizException.of(ErrorCode.NOT_FOUND);
        if (systemPrompt == null || systemPrompt.isBlank() || systemPrompt.length() > 8000) throw new BizException(ErrorCode.BAD_REQUEST, "提示词 1–8000 字");
        PromptTemplate last = promptMapper.selectOne(new LambdaQueryWrapper<PromptTemplate>().eq(PromptTemplate::getSceneCode, scene)
                .orderByDesc(PromptTemplate::getVersion).last("limit 1"));
        PromptTemplate t = new PromptTemplate();
        t.setSceneCode(scene);
        t.setVersion(last == null ? 1 : last.getVersion() + 1);
        t.setSystemPrompt(systemPrompt);
        t.setStatus("draft");
        t.setCreatedBy(operatorId);
        promptMapper.insert(t);
        return toVO(t);
    }

    @Override
    @Transactional
    public void publishPrompt(long promptId) {
        PromptTemplate t = promptMapper.selectById(promptId);
        if (t == null) throw BizException.of(ErrorCode.NOT_FOUND);
        promptMapper.update(null, new LambdaUpdateWrapper<PromptTemplate>().eq(PromptTemplate::getSceneCode, t.getSceneCode())
                .eq(PromptTemplate::getStatus, "active").set(PromptTemplate::getStatus, "archived"));
        t.setStatus("active");
        promptMapper.updateById(t);
        cache.invalidateAll();
    }

    // ── 调用日志、统计 ──

    @Override
    public PageResult<AiCallLogVO> pageLogs(int page, int size, String scene, Long userId, Boolean success) {
        LambdaQueryWrapper<AiCallLog> q = new LambdaQueryWrapper<AiCallLog>().orderByDesc(AiCallLog::getId);
        if (scene != null && !scene.isBlank()) q.eq(AiCallLog::getScene, scene);
        if (userId != null) q.eq(AiCallLog::getUserId, userId);
        if (success != null) q.eq(AiCallLog::getSuccess, success);
        Page<AiCallLog> p = callLogMapper.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(l -> new AiCallLogVO(l.getId(), l.getUserId(), l.getScene(), l.getProviderId(), l.getModel(),
                zeroIfNull(l.getPromptTokens()), zeroIfNull(l.getCompletionTokens()), zeroIfNull(l.getLatencyMs()), Boolean.TRUE.equals(l.getSuccess()), l.getError(), l.getCreatedAt())).toList());
    }

    @Override
    public AiStatsVO todayStats() {
        LocalDateTime from = LocalDate.now().atStartOfDay();
        long total = callLogMapper.selectCount(new LambdaQueryWrapper<AiCallLog>().ge(AiCallLog::getCreatedAt, from));
        long fail = callLogMapper.selectCount(new LambdaQueryWrapper<AiCallLog>().ge(AiCallLog::getCreatedAt, from).eq(AiCallLog::getSuccess, false));
        String tok = kv.get("ai:tok:" + LocalDate.now());
        return new AiStatsVO(total, fail, total == 0 ? 0 : Math.round(fail * 1000.0 / total) / 10.0, tok == null ? 0 : Long.parseLong(tok));
    }

    private AiProviderVO toVO(AiProvider p) {
        String key = p.getApiKeyEnc() == null ? "" : CryptoService.mask(crypto.decrypt(p.getApiKeyEnc()));
        return new AiProviderVO(p.getId(), p.getName(), p.getBaseUrl(), key, p.getDefaultModel(), Boolean.TRUE.equals(p.getEnabled()),
                zeroIfNull(p.getTimeoutMs()), zeroIfNull(p.getPricePerMTokens()), p.getRemark());
    }

    private static PromptVO toVO(PromptTemplate t) {
        return new PromptVO(t.getId(), t.getSceneCode(), t.getVersion(), t.getSystemPrompt(), t.getStatus(), t.getCreatedAt());
    }

    private static int zeroIfNull(Integer v) {
        return v == null ? 0 : v;
    }
}
