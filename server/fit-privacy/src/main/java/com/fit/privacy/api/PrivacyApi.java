package com.fit.privacy.api;

import com.fit.common.data.PageResult;

import java.time.LocalDateTime;
import java.util.List;

/** 隐私协议版本与用户同意记录 */
public interface PrivacyApi {
    Policy current();

    /** 用户是否已同意当前版本（basic 范围）——需要同意才能用的接口由鉴权层调用 */
    boolean hasConsent(long userId, String scope);

    List<Policy> policies();

    void publish(Policy p, long operatorId);

    PageResult<Consent> consents(int page, int size, Long userId);

    record Policy(int version, String title, String privacyUrl, String termsUrl, String summary, LocalDateTime effectiveAt) {}

    record Consent(long id, long userId, int policyVersion, String scope, LocalDateTime agreedAt, LocalDateTime revokedAt, String ip) {}
}
