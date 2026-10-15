package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.vo.admin.AdminLoginVO;
import com.leanmuscle.fitness.vo.admin.AdminProfileVO;

/**
 * 后台登录：BCrypt 密码 + TOTP 二次验证 + 失败锁定 + 可选 IP 白名单（系统参数 admin.ipAllowlist）。
 * 会话存 Redis（adm:sess:{sha256(token)}），空闲 30 分钟过期，最长 12 小时。
 */
public interface AdminAuthService {
    AdminLoginVO login(String username, String password, String otp, String ip);

    /** 校验令牌，返回管理员 ID；顺带续期空闲时间 */
    long verify(String token, String ip);

    void logout(String token);

    AdminProfileVO getProfile(long adminId);

    void changePassword(long adminId, String oldPassword, String newPassword);

    /** 开启二次验证第一步：生成密钥（暂存 10 分钟），返回 otpauth:// 地址给前端生成二维码 */
    String totpSetup(long adminId);

    void totpConfirm(long adminId, String code);
}
