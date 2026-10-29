package com.leanmuscle.fitness.common.util;

import com.leanmuscle.fitness.common.exception.BizException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertThrows;

/** SSRF：后台填写的服务商地址不能指向内网 */
class UrlSafetyUtilsTest {
    @Test
    void rejectsUnsafeTargets() {
        for (String u : new String[]{"http://api.deepseek.com", "https://127.0.0.1/v1", "https://10.0.0.5", "https://[::1]/x", "https://localhost/v1",
                "https://metadata.google.internal", "https://user:pw@api.deepseek.com", "ftp://x.com", "not a url"}) {
            assertThrows(BizException.class, () -> UrlSafetyUtils.requireSafeUrl(u), u);
        }
    }
}
