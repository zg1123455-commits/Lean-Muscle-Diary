package com.leanmuscle.fitness.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

/** 微信运动数据解密：AES-128-CBC，和微信加密方式一致；密钥不对返回 null */
class WeRunServiceImplTest {
    @Test
    void decryptsWeChatFormat() throws Exception {
        byte[] key = "0123456789abcdef".getBytes(), iv = "fedcba9876543210".getBytes();
        String plain = "{\"stepInfoList\":[{\"timestamp\":1793116800,\"step\":8123}],\"watermark\":{\"appid\":\"wx0e7326e38586ddcc\",\"timestamp\":1793150000}}";
        Cipher c = Cipher.getInstance("AES/CBC/PKCS5Padding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new IvParameterSpec(iv));
        String enc = Base64.getEncoder().encodeToString(c.doFinal(plain.getBytes(StandardCharsets.UTF_8)));
        JsonNode j = WeRunServiceImpl.decrypt(Base64.getEncoder().encodeToString(key), enc, Base64.getEncoder().encodeToString(iv));
        assertNotNull(j);
        assertEquals(8123, j.path("stepInfoList").get(0).path("step").asInt());
        assertEquals("wx0e7326e38586ddcc", j.path("watermark").path("appid").asText());
        assertNull(WeRunServiceImpl.decrypt(Base64.getEncoder().encodeToString("wrongwrongwrong!".getBytes()), enc, Base64.getEncoder().encodeToString(iv)));
        assertNull(WeRunServiceImpl.decrypt(null, enc, "x"));
    }
}
