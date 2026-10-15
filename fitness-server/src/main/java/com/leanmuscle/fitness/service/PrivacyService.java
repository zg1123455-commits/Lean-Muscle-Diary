package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.PrivacyPolicyDTO;
import com.leanmuscle.fitness.vo.admin.PrivacyConsentVO;
import com.leanmuscle.fitness.vo.admin.PrivacyPolicyVO;

import java.util.List;

/** 隐私协议版本与用户同意记录 */
public interface PrivacyService {
    /** 当前生效版本 */
    PrivacyPolicyVO current();

    void agree(long userId, int policyVersion, String scope, String ip, String userAgent);

    void revoke(long userId, String scope);

    /** 用户是否已同意当前版本 */
    boolean hasConsent(long userId, String scope);

    // ── 后台 ──
    List<PrivacyPolicyVO> listPolicies();

    void publish(PrivacyPolicyDTO dto, long operatorId);

    PageResult<PrivacyConsentVO> pageConsents(int page, int size, Long userId);

    /** 注销后同意记录保留（合规留存），只去掉 IP 和设备信息 */
    void anonymizeUser(long userId);
}
