package com.leanmuscle.fitness.common.util;

import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;

import java.net.InetAddress;
import java.net.URI;

/**
 * SSRF 防护：后台填写的服务商地址必须是 https、域名形式，且解析结果不能是内网、环回、链路本地、云元数据地址。
 * 每次调用前都检查（防 DNS 重绑定把域名改指向内网）。
 */
public final class UrlSafetyUtils {
    private UrlSafetyUtils() {}

    public static URI requireSafeUrl(String url) {
        URI u;
        try {
            u = URI.create(url.strip());
        } catch (Exception e) {
            throw new BizException(ErrorCode.BAD_REQUEST, "接口地址格式不对");
        }
        if (!"https".equalsIgnoreCase(u.getScheme()) || u.getHost() == null || u.getUserInfo() != null)
            throw new BizException(ErrorCode.BAD_REQUEST, "接口地址必须是 https 域名");
        String host = u.getHost();
        if (host.matches("[\\d.]+") || host.contains(":") || host.equalsIgnoreCase("localhost") || host.endsWith(".local") || host.endsWith(".internal"))
            throw new BizException(ErrorCode.BAD_REQUEST, "不允许 IP 直连或内网地址");
        try {
            for (InetAddress a : InetAddress.getAllByName(host)) {
                if (a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || a.isAnyLocalAddress() || a.isMulticastAddress()
                        || a.getHostAddress().startsWith("100.64.") || a.getHostAddress().startsWith("169.254.") || a.getHostAddress().startsWith("fd")
                        || a.getHostAddress().startsWith("fc"))
                    throw new BizException(ErrorCode.BAD_REQUEST, "接口地址解析到了内网");
            }
        } catch (BizException e) {
            throw e;
        } catch (Exception e) {
            throw new BizException(ErrorCode.BAD_REQUEST, "接口地址无法解析");
        }
        return u;
    }
}
