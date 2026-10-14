package com.fit.admin.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fit.admin.security.Perm;
import com.fit.admin.security.Totp;
import com.fit.common.crypto.CryptoService;
import com.fit.common.crypto.Hash;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.util.Json;
import com.fit.config.api.ConfigApi;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import com.fit.common.kv.KvStore;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/**
 * 后台登录：BCrypt 密码 + TOTP 二次验证 + 失败锁定 + 可选 IP 白名单。
 * 会话存 Redis（adm:sess:{token}），空闲 30 分钟过期，最长 12 小时。
 */
@Service
public class AdminAuthService {
    private static final Logger log = LoggerFactory.getLogger(AdminAuthService.class);
    private static final BCryptPasswordEncoder BCRYPT = new BCryptPasswordEncoder(12);
    /** 账号不存在时也跑一次同样耗时的比对，避免通过响应时间探测账号是否存在 */
    private static final String DUMMY_HASH = BCRYPT.encode("timing-equalizer-" + System.nanoTime());
    private static final Duration IDLE = Duration.ofMinutes(30), MAX_AGE = Duration.ofHours(12);

    private final Mappers.AdminUserMapper users;
    private final Mappers.AdminRoleMapper roles;
    private final KvStore kv;
    private final CryptoService crypto;
    private final ConfigApi config;
    private final String initPassword;

    public AdminAuthService(Mappers.AdminUserMapper users, Mappers.AdminRoleMapper roles, KvStore kv, CryptoService crypto, ConfigApi config,
                            @Value("${fit.admin.init-password:}") String initPassword) {
        this.users = users;
        this.roles = roles;
        this.kv = kv;
        this.crypto = crypto;
        this.config = config;
        this.initPassword = initPassword;
    }

    public record Me(long id, String username, String displayName, List<String> roles, Set<String> perms, boolean totpEnabled, boolean mustChangePwd) {}

    public record LoginResult(String token, Me me) {}

    /** 首次启动：没有任何管理员时，用环境变量里的初始密码建超级管理员（首次登录必须改密码） */
    @PostConstruct
    void initAdmin() {
        try {
            if (users.selectCount(null) > 0) return;
            if (initPassword == null || initPassword.length() < 12) {
                log.warn("还没有后台管理员，且未设置 FIT_ADMIN_INIT_PASSWORD（至少 12 位），暂不创建");
                return;
            }
            Entities.AdminUser u = new Entities.AdminUser();
            u.username = "admin";
            u.displayName = "超级管理员";
            u.passwordHash = BCRYPT.encode(initPassword);
            u.roleCodes = "super";
            u.enabled = true;
            u.mustChangePwd = true;
            users.insert(u);
            log.info("已创建初始管理员 admin，首次登录需修改密码");
        } catch (Exception e) {
            log.warn("初始化管理员失败（数据库可能还没就绪）: {}", e.getMessage());
        }
    }

    public LoginResult login(String username, String password, String otp, String ip) {
        checkIp(ip);
        String lockKey = "adm:fail:" + username.toLowerCase();
        String fails = kv.get(lockKey);
        if (fails != null && Integer.parseInt(fails) >= 5) throw BizException.of(ErrorCode.ADMIN_LOCKED);
        Entities.AdminUser u = users.selectOne(new QueryWrapper<Entities.AdminUser>().eq("username", username));
        boolean active = u != null && Boolean.TRUE.equals(u.enabled);
        boolean ok = BCRYPT.matches(password == null ? "" : password, active ? u.passwordHash : DUMMY_HASH) && active;
        if (ok && u.totpSecretEnc != null) {
            if (otp == null || otp.isBlank()) throw BizException.of(ErrorCode.ADMIN_OTP);
            ok = Totp.verify(crypto.decrypt(u.totpSecretEnc), otp, System.currentTimeMillis());
        }
        if (!ok) {
            kv.incr(lockKey, 1, Duration.ofMinutes(15));
            log.warn("后台登录失败 user={} ip={}", username, ip);
            throw new BizException(ErrorCode.UNAUTHORIZED, "账号、密码或验证码不对");
        }
        kv.delete(lockKey);
        u.lastLoginAt = LocalDateTime.now();
        u.lastLoginIp = ip;
        users.updateById(u);
        String token = Hash.randomHex(32);
        String key = "adm:sess:" + Hash.sha256Hex(token);
        kv.hset(key, Map.of("id", String.valueOf(u.getId()), "at", String.valueOf(System.currentTimeMillis())), IDLE);
        return new LoginResult(token, me(u));
    }

    /** 校验令牌，返回管理员 ID；顺带续期空闲时间 */
    public long verify(String token, String ip) {
        checkIp(ip);
        if (token == null || !token.matches("[0-9a-f]{64}")) throw BizException.of(ErrorCode.UNAUTHORIZED);
        String key = "adm:sess:" + Hash.sha256Hex(token);
        Map<String, String> s = kv.hgetAll(key);
        if (s.isEmpty()) throw BizException.of(ErrorCode.UNAUTHORIZED);
        if (System.currentTimeMillis() - Long.parseLong(s.get("at")) > MAX_AGE.toMillis()) {
            kv.delete(key);
            throw BizException.of(ErrorCode.UNAUTHORIZED);
        }
        kv.expire(key, IDLE);
        return Long.parseLong(s.get("id"));
    }

    public void logout(String token) {
        if (token != null) kv.delete("adm:sess:" + Hash.sha256Hex(token));
    }

    public Me me(long id) {
        Entities.AdminUser u = users.selectById(id);
        if (u == null || !Boolean.TRUE.equals(u.enabled)) throw BizException.of(ErrorCode.UNAUTHORIZED);
        return me(u);
    }

    private Me me(Entities.AdminUser u) {
        List<String> rc = roleList(u.roleCodes);
        Set<String> perms = new LinkedHashSet<>();
        for (String r : rc) {
            if ("super".equals(r)) { perms.addAll(Perm.catalog().keySet()); continue; }
            Entities.AdminRole role = roles.selectById(r);
            if (role != null && role.permissions != null) perms.addAll(Json.read(role.permissions, new TypeReference<List<String>>() {}));
        }
        return new Me(u.getId(), u.username, u.displayName, rc, perms, u.totpSecretEnc != null, Boolean.TRUE.equals(u.mustChangePwd));
    }

    static List<String> roleList(String codes) {
        return codes == null || codes.isBlank() ? List.of() : Arrays.stream(codes.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    public void changePassword(long id, String oldPwd, String newPwd) {
        Entities.AdminUser u = users.selectById(id);
        if (u == null || !BCRYPT.matches(oldPwd, u.passwordHash)) throw new BizException(ErrorCode.BAD_REQUEST, "原密码不对");
        checkStrength(newPwd);
        u.passwordHash = BCRYPT.encode(newPwd);
        u.mustChangePwd = false;
        users.updateById(u);
    }

    public static void checkStrength(String p) {
        if (p == null || p.length() < 12 || !p.matches(".*[A-Za-z].*") || !p.matches(".*\\d.*") || !p.matches(".*[^A-Za-z0-9].*"))
            throw new BizException(ErrorCode.BAD_REQUEST, "密码至少 12 位，包含字母、数字和符号");
    }

    public static String hash(String p) {
        return BCRYPT.encode(p);
    }

    /** 开启二次验证第一步：生成密钥（暂存 10 分钟），返回给前端生成二维码 */
    public String totpSetup(long id) {
        Entities.AdminUser u = users.selectById(id);
        String secret = Totp.newSecret();
        kv.set("adm:totp:" + id, secret, Duration.ofMinutes(10));
        return Totp.uri("FitAdmin", u.username, secret);
    }

    public void totpConfirm(long id, String code) {
        String secret = kv.get("adm:totp:" + id);
        if (secret == null || !Totp.verify(secret, code, System.currentTimeMillis())) throw new BizException(ErrorCode.BAD_REQUEST, "验证码不对或已过期");
        Entities.AdminUser u = users.selectById(id);
        u.totpSecretEnc = crypto.encrypt(secret);
        users.updateById(u);
        kv.delete("adm:totp:" + id);
    }

    private void checkIp(String ip) {
        String[] allow = config.get("admin.ipAllowlist", String[].class, new String[0]);
        if (allow.length == 0) return;
        for (String a : allow) {
            if (a.equals(ip) || (a.endsWith("*") && ip.startsWith(a.substring(0, a.length() - 1)))) return;
        }
        throw new BizException(ErrorCode.FORBIDDEN, "当前网络不允许访问后台");
    }
}
