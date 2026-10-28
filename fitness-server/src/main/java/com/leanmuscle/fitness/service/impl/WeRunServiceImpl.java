package com.leanmuscle.fitness.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.leanmuscle.fitness.client.wechat.WeChatClient;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.dto.app.WeRunDTO;
import com.leanmuscle.fitness.service.UserService;
import com.leanmuscle.fitness.service.WeRunService;
import com.leanmuscle.fitness.vo.app.WeRunVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class WeRunServiceImpl implements WeRunService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private static final ObjectMapper JSON = new ObjectMapper();

    private final WeChatClient weChatClient;
    private final UserService userService;

    @Override
    public WeRunVO decrypt(long userId, WeRunDTO dto) {
        WeChatClient.Session s = weChatClient.code2Session(dto.getCode());
        // code 必须是同一个微信账号的，防止拿别人的 code 解密
        if (!s.openid().equals(userService.getOpenid(userId))) throw BizException.of(ErrorCode.WX_WERUN);
        if (weChatClient.mock()) return mock();
        JsonNode j = decrypt(s.sessionKey(), dto.getEncryptedData(), dto.getIv());
        if (j == null || !weChatClient.appid().equals(j.path("watermark").path("appid").asText())) {
            log.warn("微信运动数据解密失败或水印不符 user={}", userId);
            throw BizException.of(ErrorCode.WX_WERUN);
        }
        List<WeRunVO.Day> days = new ArrayList<>();
        for (JsonNode d : j.path("stepInfoList")) {
            LocalDate date = Instant.ofEpochSecond(d.path("timestamp").asLong()).atZone(ZONE).toLocalDate();
            days.add(new WeRunVO.Day(date, Math.max(0, Math.min(200_000, d.path("step").asInt()))));
        }
        days.sort(Comparator.comparing(WeRunVO.Day::getDate));
        LocalDate today = LocalDate.now(ZONE);
        int t = days.stream().filter(d -> d.getDate().equals(today)).mapToInt(WeRunVO.Day::getStep).findFirst().orElse(0);
        return new WeRunVO(t, days);
    }

    /** AES-128-CBC，PKCS#7（Java 里叫 PKCS5Padding），key / iv / 密文都是 Base64 */
    static JsonNode decrypt(String sessionKey, String encryptedData, String iv) {
        if (sessionKey == null || sessionKey.isBlank()) return null;
        try {
            Cipher c = Cipher.getInstance("AES/CBC/PKCS5Padding");
            c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(Base64.getDecoder().decode(sessionKey), "AES"), new IvParameterSpec(Base64.getDecoder().decode(iv)));
            return JSON.readTree(new String(c.doFinal(Base64.getDecoder().decode(encryptedData)), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    /** 本地模拟登录时没有 session_key：给一组固定的演示数据 */
    private static WeRunVO mock() {
        LocalDate today = LocalDate.now(ZONE);
        List<WeRunVO.Day> days = new ArrayList<>();
        for (int i = 6; i >= 0; i--) days.add(new WeRunVO.Day(today.minusDays(i), 6000 + i * 431));
        return new WeRunVO(6000, days);
    }
}
