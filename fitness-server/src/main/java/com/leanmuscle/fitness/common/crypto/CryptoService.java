package com.leanmuscle.fitness.common.crypto;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * 字段级加密：AES-256-GCM，密文格式 = "v1:" + base64(iv[12] + ciphertext+tag)。
 * 密钥来自环境变量 CRYPTO_KEY（base64 的 32 字节），不落库、不进镜像。
 * 用于：用户数据快照、体检报告解析结果、AI 服务商 Key、管理员 TOTP 密钥。
 */
@Component
public class CryptoService {
    private static final String PREFIX = "v1:";
    private static final SecureRandom RNG = new SecureRandom();
    private final SecretKeySpec key;

    public CryptoService(@Value("${fitness.crypto.key}") String base64Key) {
        byte[] k = Base64.getDecoder().decode(base64Key);
        if (k.length != 32) throw new IllegalStateException("CRYPTO_KEY 必须是 base64 编码的 32 字节");
        this.key = new SecretKeySpec(k, "AES");
    }

    public String encrypt(String plain) {
        if (plain == null) return null;
        try {
            byte[] iv = new byte[12];
            RNG.nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
            byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            return PREFIX + Base64.getEncoder().encodeToString(ByteBuffer.allocate(12 + ct.length).put(iv).put(ct).array());
        } catch (Exception e) {
            throw new IllegalStateException("加密失败", e);
        }
    }

    public String decrypt(String enc) {
        if (enc == null) return null;
        if (!enc.startsWith(PREFIX)) throw new IllegalArgumentException("不认识的密文格式");
        try {
            byte[] all = Base64.getDecoder().decode(enc.substring(PREFIX.length()));
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, all, 0, 12));
            return new String(c.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("解密失败", e);
        }
    }

    /** 管理后台展示用：只露出前 3 位和后 4 位 */
    public static String mask(String s) {
        if (s == null || s.isEmpty()) return "";
        if (s.length() <= 8) return "****";
        return s.substring(0, 3) + "****" + s.substring(s.length() - 4);
    }
}
