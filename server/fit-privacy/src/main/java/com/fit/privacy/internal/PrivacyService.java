package com.fit.privacy.internal;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fit.common.data.PageResult;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.event.UserDeletedEvent;
import com.fit.privacy.api.PrivacyApi;
import org.springframework.context.event.EventListener;
import com.fit.common.kv.KvStore;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
public class PrivacyService implements PrivacyApi {
    private static final Set<String> SCOPES = Set.of("basic", "health");
    private final Mappers.PolicyMapper policies;
    private final Mappers.ConsentMapper consents;
    private final KvStore kv;

    public PrivacyService(Mappers.PolicyMapper policies, Mappers.ConsentMapper consents, KvStore kv) {
        this.policies = policies;
        this.consents = consents;
        this.kv = kv;
    }

    private volatile Policy cur;
    private volatile long curAt;

    /** 当前生效版本：每个请求都要用，进程内缓存 60 秒 */
    @Override
    public Policy current() {
        Policy c = cur;
        if (c != null && System.currentTimeMillis() - curAt < 60_000) return c;
        PrivacyPolicy p = policies.selectOne(new LambdaQueryWrapper<PrivacyPolicy>().le(PrivacyPolicy::getEffectiveAt, LocalDateTime.now())
                .orderByDesc(PrivacyPolicy::getVersion).last("limit 1"));
        if (p == null) throw new IllegalStateException("没有生效的隐私协议");
        cur = toPolicy(p);
        curAt = System.currentTimeMillis();
        return cur;
    }

    public void agree(long userId, int version, String scope, String ip, String ua) {
        if (!SCOPES.contains(scope)) throw new BizException(ErrorCode.BAD_REQUEST, "未知的授权范围");
        if (version != current().version()) throw new BizException(ErrorCode.CONFLICT, "协议已更新，请重新阅读后同意");
        PrivacyConsent c = new PrivacyConsent();
        c.setUserId(userId);
        c.setPolicyVersion(version);
        c.setScope(scope);
        c.setAgreedAt(LocalDateTime.now());
        c.setIp(ip);
        c.setUserAgent(ua == null ? null : ua.substring(0, Math.min(255, ua.length())));
        consents.insert(c);
        kv.delete(cacheKey(userId, scope, version));
    }

    public void revoke(long userId, String scope) {
        if (!SCOPES.contains(scope)) throw new BizException(ErrorCode.BAD_REQUEST, "未知的授权范围");
        consents.update(null, new LambdaUpdateWrapper<PrivacyConsent>().eq(PrivacyConsent::getUserId, userId).eq(PrivacyConsent::getScope, scope)
                .isNull(PrivacyConsent::getRevokedAt).set(PrivacyConsent::getRevokedAt, LocalDateTime.now()));
        kv.delete(cacheKey(userId, scope, current().version()));
    }

    @Override
    public boolean hasConsent(long userId, String scope) {
        int ver = current().version();
        String key = cacheKey(userId, scope, ver), v = kv.get(key);
        if (v == null) {
            // 鉴权过滤器阶段 CurrentUser 已设置，user_id 条件由拦截器追加；这里显式带上，后台调用时同样正确
            boolean ok = consents.selectCount(new LambdaQueryWrapper<PrivacyConsent>().eq(PrivacyConsent::getUserId, userId).eq(PrivacyConsent::getScope, scope)
                    .eq(PrivacyConsent::getPolicyVersion, ver).isNull(PrivacyConsent::getRevokedAt)) > 0;
            v = ok ? "1" : "0";
            kv.set(key, v, Duration.ofMinutes(10));
        }
        return "1".equals(v);
    }

    @Override
    public List<Policy> policies() {
        return policies.selectList(new LambdaQueryWrapper<PrivacyPolicy>().orderByDesc(PrivacyPolicy::getVersion)).stream().map(PrivacyService::toPolicy).toList();
    }

    @Override
    public void publish(Policy p, long operatorId) {
        int next = policies.selectList(null).stream().mapToInt(PrivacyPolicy::getVersion).max().orElse(0) + 1;
        if (p.privacyUrl() == null || !p.privacyUrl().startsWith("https://") || p.termsUrl() == null || !p.termsUrl().startsWith("https://"))
            throw new BizException(ErrorCode.BAD_REQUEST, "协议地址必须是 https");
        PrivacyPolicy e = new PrivacyPolicy();
        e.setVersion(next);
        e.setTitle(p.title());
        e.setPrivacyUrl(p.privacyUrl());
        e.setTermsUrl(p.termsUrl());
        e.setSummary(p.summary());
        e.setEffectiveAt(p.effectiveAt() == null ? LocalDateTime.now() : p.effectiveAt());
        e.setCreatedBy(operatorId);
        policies.insert(e);
        cur = null; // 缓存键带版本号，新版本生效后自然按新版本重新判断
    }

    @Override
    public PageResult<Consent> consents(int page, int size, Long userId) {
        LambdaQueryWrapper<PrivacyConsent> q = new LambdaQueryWrapper<PrivacyConsent>().orderByDesc(PrivacyConsent::getId);
        if (userId != null) q.eq(PrivacyConsent::getUserId, userId);
        Page<PrivacyConsent> p = consents.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(c -> new Consent(c.getId(), c.getUserId(), c.getPolicyVersion(), c.getScope(), c.getAgreedAt(), c.getRevokedAt(), c.getIp())).toList());
    }

    /** 注销后同意记录保留（合规留存），只去掉 IP 和设备信息 */
    @EventListener
    public void onUserDeleted(UserDeletedEvent e) {
        consents.update(null, new LambdaUpdateWrapper<PrivacyConsent>().eq(PrivacyConsent::getUserId, e.userId()).set(PrivacyConsent::getIp, null).set(PrivacyConsent::getUserAgent, null));
    }

    private static String cacheKey(long userId, String scope, int version) {
        return "privacy:ok:" + version + ":" + userId + ":" + scope;
    }

    private static Policy toPolicy(PrivacyPolicy p) {
        return new Policy(p.getVersion(), p.getTitle(), p.getPrivacyUrl(), p.getTermsUrl(), p.getSummary(), p.getEffectiveAt());
    }

}
