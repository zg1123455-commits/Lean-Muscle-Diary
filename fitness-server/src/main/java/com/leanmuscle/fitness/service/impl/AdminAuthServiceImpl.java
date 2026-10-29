package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.constant.AdminPermission;
import com.leanmuscle.fitness.common.crypto.CryptoService;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.HashUtils;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.common.util.PasswordUtils;
import com.leanmuscle.fitness.common.util.TotpUtils;
import com.leanmuscle.fitness.entity.AdminRole;
import com.leanmuscle.fitness.entity.AdminUser;
import com.leanmuscle.fitness.mapper.AdminRoleMapper;
import com.leanmuscle.fitness.mapper.AdminUserMapper;
import com.leanmuscle.fitness.service.AdminAuthService;
import com.leanmuscle.fitness.service.ConfigService;
import com.leanmuscle.fitness.vo.admin.AdminLoginVO;
import com.leanmuscle.fitness.vo.admin.AdminProfileVO;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

@Slf4j
@Service
public class AdminAuthServiceImpl implements AdminAuthService {
    private static final Duration IDLE = Duration.ofMinutes(30), MAX_AGE = Duration.ofHours(12);
    private static final int MAX_FAILS = 5;

    private final AdminUserMapper adminUserMapper;
    private final AdminRoleMapper adminRoleMapper;
    private final KvStore kv;
    private final CryptoService crypto;
    private final ConfigService configService;
    private final String initPassword;

    public AdminAuthServiceImpl(AdminUserMapper adminUserMapper, AdminRoleMapper adminRoleMapper, KvStore kv, CryptoService crypto, ConfigService configService,
                                @Value("${fitness.admin.init-password:}") String initPassword) {
        this.adminUserMapper = adminUserMapper;
        this.adminRoleMapper = adminRoleMapper;
        this.kv = kv;
        this.crypto = crypto;
        this.configService = configService;
        this.initPassword = initPassword;
    }

    /** 首次启动：还没有任何管理员时，用环境变量 FIT_ADMIN_INIT_PASSWORD 建超级管理员 admin（首次登录必须改密码） */
    @PostConstruct
    void createInitialAdmin() {
        try {
            if (adminUserMapper.selectCount(null) > 0) return;
            if (initPassword == null || initPassword.length() < 12) {
                log.warn("还没有后台管理员，且未设置 FIT_ADMIN_INIT_PASSWORD（至少 12 位），暂不创建");
                return;
            }
            AdminUser u = new AdminUser();
            u.setUsername("admin");
            u.setDisplayName("超级管理员");
            u.setPasswordHash(PasswordUtils.hash(initPassword));
            u.setRoleCodes("super");
            u.setEnabled(true);
            u.setMustChangePwd(true);
            adminUserMapper.insert(u);
            log.info("已创建初始管理员 admin，首次登录需修改密码");
        } catch (Exception e) {
            log.warn("初始化管理员失败（数据库可能还没就绪）: {}", e.getMessage());
        }
    }

    @Override
    public AdminLoginVO login(String username, String password, String otp, String ip) {
        checkIp(ip);
        String lockKey = "adm:fail:" + username.toLowerCase();
        String fails = kv.get(lockKey);
        if (fails != null && Integer.parseInt(fails) >= MAX_FAILS) throw BizException.of(ErrorCode.ADMIN_LOCKED);
        AdminUser u = adminUserMapper.selectOne(new LambdaQueryWrapper<AdminUser>().eq(AdminUser::getUsername, username));
        boolean active = u != null && Boolean.TRUE.equals(u.getEnabled());
        boolean ok = PasswordUtils.matches(password, active ? u.getPasswordHash() : null);
        if (ok && u.getTotpSecretEnc() != null) {
            if (otp == null || otp.isBlank()) throw BizException.of(ErrorCode.ADMIN_OTP);
            ok = TotpUtils.verify(crypto.decrypt(u.getTotpSecretEnc()), otp, System.currentTimeMillis());
        }
        if (!ok) {
            kv.incr(lockKey, 1, Duration.ofMinutes(15));
            log.warn("后台登录失败 user={} ip={}", username, ip);
            throw new BizException(ErrorCode.UNAUTHORIZED, "账号、密码或验证码不对");
        }
        kv.delete(lockKey);
        u.setLastLoginAt(LocalDateTime.now());
        u.setLastLoginIp(ip);
        adminUserMapper.updateById(u);
        String token = HashUtils.randomHex(32);
        kv.hset(sessionKey(token), Map.of("id", String.valueOf(u.getId()), "at", String.valueOf(System.currentTimeMillis())), IDLE);
        return new AdminLoginVO(token, toProfile(u));
    }

    @Override
    public long verify(String token, String ip) {
        checkIp(ip);
        if (token == null || !token.matches("[0-9a-f]{64}")) throw BizException.of(ErrorCode.UNAUTHORIZED);
        String key = sessionKey(token);
        Map<String, String> s = kv.hgetAll(key);
        if (s.isEmpty()) throw BizException.of(ErrorCode.UNAUTHORIZED);
        if (System.currentTimeMillis() - Long.parseLong(s.get("at")) > MAX_AGE.toMillis()) {
            kv.delete(key);
            throw BizException.of(ErrorCode.UNAUTHORIZED);
        }
        kv.expire(key, IDLE);
        return Long.parseLong(s.get("id"));
    }

    @Override
    public void logout(String token) {
        if (token != null) kv.delete(sessionKey(token));
    }

    @Override
    public AdminProfileVO getProfile(long adminId) {
        AdminUser u = adminUserMapper.selectById(adminId);
        if (u == null || !Boolean.TRUE.equals(u.getEnabled())) throw BizException.of(ErrorCode.UNAUTHORIZED);
        return toProfile(u);
    }

    @Override
    public void changePassword(long adminId, String oldPassword, String newPassword) {
        AdminUser u = adminUserMapper.selectById(adminId);
        if (u == null || !PasswordUtils.matches(oldPassword, u.getPasswordHash())) throw new BizException(ErrorCode.BAD_REQUEST, "原密码不对");
        PasswordUtils.checkStrength(newPassword);
        u.setPasswordHash(PasswordUtils.hash(newPassword));
        u.setMustChangePwd(false);
        adminUserMapper.updateById(u);
    }

    @Override
    public String totpSetup(long adminId) {
        AdminUser u = adminUserMapper.selectById(adminId);
        String secret = TotpUtils.newSecret();
        kv.set("adm:totp:" + adminId, secret, Duration.ofMinutes(10));
        return TotpUtils.otpAuthUri("FitAdmin", u.getUsername(), secret);
    }

    @Override
    public void totpConfirm(long adminId, String code) {
        String secret = kv.get("adm:totp:" + adminId);
        if (secret == null || !TotpUtils.verify(secret, code, System.currentTimeMillis())) throw new BizException(ErrorCode.BAD_REQUEST, "验证码不对或已过期");
        AdminUser u = adminUserMapper.selectById(adminId);
        u.setTotpSecretEnc(crypto.encrypt(secret));
        adminUserMapper.updateById(u);
        kv.delete("adm:totp:" + adminId);
    }

    /** 角色编码（逗号分隔）→ 列表 */
    static List<String> roleList(String codes) {
        return codes == null || codes.isBlank() ? List.of() : Arrays.stream(codes.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private AdminProfileVO toProfile(AdminUser u) {
        List<String> roles = roleList(u.getRoleCodes());
        Set<String> perms = new LinkedHashSet<>();
        for (String r : roles) {
            if ("super".equals(r)) {
                perms.addAll(AdminPermission.catalog().keySet());
                continue;
            }
            AdminRole role = adminRoleMapper.selectById(r);
            if (role != null && role.getPermissions() != null) perms.addAll(JsonUtils.read(role.getPermissions(), new TypeReference<List<String>>() {}));
        }
        return new AdminProfileVO(u.getId(), u.getUsername(), u.getDisplayName(), roles, perms, u.getTotpSecretEnc() != null, Boolean.TRUE.equals(u.getMustChangePwd()));
    }

    private static String sessionKey(String token) {
        return "adm:sess:" + HashUtils.sha256Hex(token);
    }

    /** 系统参数 admin.ipAllowlist：["1.2.3.4", "10.0.*"]，空 = 不限制 */
    private void checkIp(String ip) {
        String[] allow = configService.get("admin.ipAllowlist", String[].class, new String[0]);
        if (allow.length == 0) return;
        for (String a : allow) {
            if (a.equals(ip) || (a.endsWith("*") && ip.startsWith(a.substring(0, a.length() - 1)))) return;
        }
        throw new BizException(ErrorCode.FORBIDDEN, "当前网络不允许访问后台");
    }
}
