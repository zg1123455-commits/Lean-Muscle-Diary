package com.fit.admin;

import com.fit.admin.security.Totp;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class TotpTest {
    /** RFC 6238 附录 B 的 SHA1 向量：密钥 "12345678901234567890"，T=59s → 94287082（取后 6 位） */
    private static final String RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

    @Test
    void rfcVector() {
        assertTrue(Totp.verify(RFC_SECRET, "287082", 59_000));
        assertTrue(Totp.verify(RFC_SECRET, "081804", 1111111109_000L));
    }

    @Test
    void rejectsWrongOrMalformed() {
        assertFalse(Totp.verify(RFC_SECRET, "000000", 59_000));
        assertFalse(Totp.verify(RFC_SECRET, "12345", 59_000));
        assertFalse(Totp.verify(null, "287082", 59_000));
    }

    @Test
    void toleratesOneStepSkewOnly() {
        assertTrue(Totp.verify(RFC_SECRET, "287082", 59_000 + 30_000));
        assertFalse(Totp.verify(RFC_SECRET, "287082", 59_000 + 90_000));
    }

    @Test
    void newSecretIsBase32() {
        assertTrue(Totp.newSecret().matches("[A-Z2-7]{32}"));
    }
}
