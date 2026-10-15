package com.leanmuscle.fitness.common.util;

import jakarta.servlet.http.HttpServletRequest;

/** 取客户端 IP：只信任 Nginx 写入的 X-Real-IP（Nginx 会覆盖客户端伪造的值），否则用直连地址。 */
public final class IpUtils {
    private IpUtils() {}

    public static String of(HttpServletRequest req) {
        String ip = req.getHeader("X-Real-IP");
        return ip != null && !ip.isBlank() && ip.length() <= 45 ? ip : req.getRemoteAddr();
    }
}
