package com.leanmuscle.fitness.common.crypto;


import com.leanmuscle.fitness.common.util.HashUtils;
import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class CryptoServiceTest {
    private final CryptoService crypto = new CryptoService(Base64.getEncoder().encodeToString(new byte[32]));

    @Test
    void encryptRoundTripAndRandomIv() {
        String a = crypto.encrypt("体重 65.2 kg"), b = crypto.encrypt("体重 65.2 kg");
        assertNotEquals(a, b, "每次加密 IV 不同");
        assertEquals("体重 65.2 kg", crypto.decrypt(a));
    }

    @Test
    void tamperedCiphertextIsRejected() {
        String c = crypto.encrypt("secret");
        byte[] raw = Base64.getDecoder().decode(c.substring(3));
        raw[raw.length - 1] ^= 1;
        assertThrows(IllegalStateException.class, () -> crypto.decrypt("v1:" + Base64.getEncoder().encodeToString(raw)));
    }

    @Test
    void wrongKeyLengthFailsFast() {
        assertThrows(IllegalStateException.class, () -> new CryptoService(Base64.getEncoder().encodeToString(new byte[16])));
    }

    @Test
    void maskKeepsOnlyEnds() {
        assertEquals("sk-****cdef", CryptoService.mask("sk-1234567890abcdef"));
        assertEquals("****", CryptoService.mask("short"));
    }

    /** 与小程序 services/sha256.ts 计算的结果一致（向量由前端实现生成），保证签名两端算法相同 */
    @Test
    void signatureMatchesMiniProgramImplementation() {
        String body = "{\"scene\":\"chat\",\"messages\":[{\"role\":\"user\",\"content\":\"卧推卡在 40 kg 怎么办？\"}]}";
        assertEquals("39cc29cbb5de46015c30f462654fed832027ad3e0081a9c7b4ead4afec07c9f2", HashUtils.sha256Hex(body));
        String payload = "POST\n/api/ai/complete\n1760000000000\nabc12345xyz\n" + HashUtils.sha256Hex(body);
        assertEquals("706f5396d9693213a8025110193df2d5d2080de5c2466b252e0418fe1436b198", HashUtils.hmacSha256Hex("k3y-for-test", payload));
        assertTrue(HashUtils.safeEquals("abc", "abc"));
        assertFalse(HashUtils.safeEquals("abc", null));
    }
}
