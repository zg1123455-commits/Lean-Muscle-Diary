package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.PrivacyPolicyDTO;
import com.leanmuscle.fitness.entity.PrivacyConsent;
import com.leanmuscle.fitness.entity.PrivacyPolicy;
import com.leanmuscle.fitness.mapper.PrivacyConsentMapper;
import com.leanmuscle.fitness.mapper.PrivacyPolicyMapper;
import com.leanmuscle.fitness.service.PrivacyService;
import com.leanmuscle.fitness.vo.admin.PrivacyConsentVO;
import com.leanmuscle.fitness.vo.admin.PrivacyPolicyVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PrivacyServiceImpl implements PrivacyService {
    private static final Set<String> SCOPES = Set.of("basic", "health");
    private final PrivacyPolicyMapper policyMapper;
    private final PrivacyConsentMapper consentMapper;
    private final KvStore kv;

    /** 当前生效版本：每个请求都要用，进程内缓存 60 秒 */
    private volatile PrivacyPolicyVO current;
    private volatile long currentAt;

    @Override
    public PrivacyPolicyVO current() {
        PrivacyPolicyVO c = current;
        if (c != null && System.currentTimeMillis() - currentAt < 60_000) return c;
        PrivacyPolicy p = policyMapper.selectOne(new LambdaQueryWrapper<PrivacyPolicy>().le(PrivacyPolicy::getEffectiveAt, LocalDateTime.now())
                .orderByDesc(PrivacyPolicy::getVersion).last("limit 1"));
        if (p == null) throw new IllegalStateException("没有生效的隐私协议");
        current = toVO(p);
        currentAt = System.currentTimeMillis();
        return current;
    }

    @Override
    public void agree(long userId, int policyVersion, String scope, String ip, String userAgent) {
        checkScope(scope);
        if (policyVersion != current().getVersion()) throw new BizException(ErrorCode.CONFLICT, "协议已更新，请重新阅读后同意");
        PrivacyConsent c = new PrivacyConsent();
        c.setUserId(userId);
        c.setPolicyVersion(policyVersion);
        c.setScope(scope);
        c.setAgreedAt(LocalDateTime.now());
        c.setIp(ip);
        c.setUserAgent(userAgent == null ? null : userAgent.substring(0, Math.min(255, userAgent.length())));
        consentMapper.insert(c);
        kv.delete(cacheKey(userId, scope, policyVersion));
    }

    @Override
    public void revoke(long userId, String scope) {
        checkScope(scope);
        consentMapper.update(null, new LambdaUpdateWrapper<PrivacyConsent>().eq(PrivacyConsent::getUserId, userId).eq(PrivacyConsent::getScope, scope)
                .isNull(PrivacyConsent::getRevokedAt).set(PrivacyConsent::getRevokedAt, LocalDateTime.now()));
        kv.delete(cacheKey(userId, scope, current().getVersion()));
    }

    @Override
    public boolean hasConsent(long userId, String scope) {
        int ver = current().getVersion();
        String key = cacheKey(userId, scope, ver), v = kv.get(key);
        if (v == null) {
            boolean ok = consentMapper.selectCount(new LambdaQueryWrapper<PrivacyConsent>().eq(PrivacyConsent::getUserId, userId).eq(PrivacyConsent::getScope, scope)
                    .eq(PrivacyConsent::getPolicyVersion, ver).isNull(PrivacyConsent::getRevokedAt)) > 0;
            v = ok ? "1" : "0";
            kv.set(key, v, Duration.ofMinutes(10));
        }
        return "1".equals(v);
    }

    @Override
    public List<PrivacyPolicyVO> listPolicies() {
        return policyMapper.selectList(new LambdaQueryWrapper<PrivacyPolicy>().orderByDesc(PrivacyPolicy::getVersion)).stream().map(PrivacyServiceImpl::toVO).toList();
    }

    @Override
    public void publish(PrivacyPolicyDTO dto, long operatorId) {
        if (dto.getPrivacyUrl() == null || !dto.getPrivacyUrl().startsWith("https://") || dto.getTermsUrl() == null || !dto.getTermsUrl().startsWith("https://"))
            throw new BizException(ErrorCode.BAD_REQUEST, "协议地址必须是 https");
        int next = policyMapper.selectList(null).stream().mapToInt(PrivacyPolicy::getVersion).max().orElse(0) + 1;
        PrivacyPolicy p = new PrivacyPolicy();
        p.setVersion(next);
        p.setTitle(dto.getTitle());
        p.setPrivacyUrl(dto.getPrivacyUrl());
        p.setTermsUrl(dto.getTermsUrl());
        p.setSummary(dto.getSummary());
        p.setEffectiveAt(dto.getEffectiveAt() == null ? LocalDateTime.now() : dto.getEffectiveAt());
        p.setCreatedBy(operatorId);
        policyMapper.insert(p);
        current = null; // 缓存键带版本号，新版本生效后自然按新版本重新判断
    }

    @Override
    public PageResult<PrivacyConsentVO> pageConsents(int page, int size, Long userId) {
        LambdaQueryWrapper<PrivacyConsent> q = new LambdaQueryWrapper<PrivacyConsent>().orderByDesc(PrivacyConsent::getId);
        if (userId != null) q.eq(PrivacyConsent::getUserId, userId);
        Page<PrivacyConsent> p = consentMapper.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(c -> new PrivacyConsentVO(c.getId(), c.getUserId(), c.getPolicyVersion(), c.getScope(),
                c.getAgreedAt(), c.getRevokedAt(), c.getIp())).toList());
    }

    @Override
    public void anonymizeUser(long userId) {
        consentMapper.update(null, new LambdaUpdateWrapper<PrivacyConsent>().eq(PrivacyConsent::getUserId, userId)
                .set(PrivacyConsent::getIp, null).set(PrivacyConsent::getUserAgent, null));
    }

    private static void checkScope(String scope) {
        if (!SCOPES.contains(scope)) throw new BizException(ErrorCode.BAD_REQUEST, "未知的授权范围");
    }

    private static String cacheKey(long userId, String scope, int version) {
        return "privacy:ok:" + version + ":" + userId + ":" + scope;
    }

    private static PrivacyPolicyVO toVO(PrivacyPolicy p) {
        return new PrivacyPolicyVO(p.getVersion(), p.getTitle(), p.getPrivacyUrl(), p.getTermsUrl(), p.getSummary(), p.getEffectiveAt());
    }
}
