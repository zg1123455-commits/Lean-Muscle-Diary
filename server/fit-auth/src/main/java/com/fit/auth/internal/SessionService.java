package com.fit.auth.internal;

import com.fit.common.crypto.Hash;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import com.fit.common.kv.KvStore;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Duration;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import java.util.Set;

/**
 * 会话：JWT 只做身份载体，真正的有效性以 Redis 会话为准（白名单），可随时踢下线。
 * sess:{sid}        → {uid, signKey}         TTL = 刷新令牌有效期（键值存储见 KvStore：Redis 或单实例内存）
 * refresh:{sha256}  → sid                    刷新令牌只存哈希，每次刷新轮换
 * usess:{uid}       → set(sid)               用于封禁 / 注销时清空该用户全部会话
 */
@Service
@EnableConfigurationProperties(AuthProperties.class)
public class SessionService {
    private final KvStore kv;
    private final AuthProperties props;
    private final SecretKey key;

    /** uid 返回给小程序：云存储直传路径 u/{uid}/... 需要它 */
    public record Issued(String token, String refreshToken, String signKey, long expiresIn, long uid) {}

    public record Session(long uid, String sid, String signKey) {}

    public SessionService(KvStore kv, AuthProperties props) {
        this.kv = kv;
        // 用户被封禁 / 注销时其他模块发 user:kick 广播
        kv.subscribe("user:kick", uid -> kickAll(Long.parseLong(uid)));
        this.props = props;
        byte[] k = Base64.getDecoder().decode(props.jwtSecret());
        if (k.length < 32) throw new IllegalStateException("fit.auth.jwt-secret 至少 32 字节");
        this.key = Keys.hmacShaKeyFor(k);
    }

    public Issued issue(long uid) {
        String sid = Hash.randomHex(16), signKey = Hash.randomHex(32);
        Duration ttl = Duration.ofSeconds(props.refreshTtlSec());
        kv.hset("sess:" + sid, Map.of("uid", String.valueOf(uid), "signKey", signKey), ttl);
        kv.sadd("usess:" + uid, sid, ttl);
        return tokens(uid, sid, signKey);
    }

    private Issued tokens(long uid, String sid, String signKey) {
        String refresh = Hash.randomHex(32);
        kv.set("refresh:" + Hash.sha256Hex(refresh), sid, Duration.ofSeconds(props.refreshTtlSec()));
        long now = System.currentTimeMillis();
        String jwt = Jwts.builder().subject(String.valueOf(uid)).claim("sid", sid).issuedAt(new Date(now))
                .expiration(new Date(now + props.accessTtlSec() * 1000)).signWith(key).compact();
        return new Issued(jwt, refresh, signKey, props.accessTtlSec(), uid);
    }

    /** 刷新令牌一次性使用：用过即删，返回新的一对；签名密钥不变 */
    public Issued refresh(String refreshToken) {
        if (refreshToken == null || !refreshToken.matches("[0-9a-f]{64}")) throw BizException.of(ErrorCode.UNAUTHORIZED);
        String sid = kv.getAndDelete("refresh:" + Hash.sha256Hex(refreshToken));
        if (sid == null) throw BizException.of(ErrorCode.UNAUTHORIZED);
        Map<String, String> s = kv.hgetAll("sess:" + sid);
        if (s.isEmpty()) throw BizException.of(ErrorCode.UNAUTHORIZED);
        long uid = Long.parseLong(s.get("uid"));
        kv.expire("sess:" + sid, Duration.ofSeconds(props.refreshTtlSec()));
        return tokens(uid, sid, s.get("signKey"));
    }

    public Session verify(String bearer) {
        if (bearer == null || !bearer.startsWith("Bearer ")) throw BizException.of(ErrorCode.UNAUTHORIZED);
        Claims c;
        try {
            c = Jwts.parser().verifyWith(key).build().parseSignedClaims(bearer.substring(7)).getPayload();
        } catch (io.jsonwebtoken.ExpiredJwtException e) {
            throw BizException.of(ErrorCode.TOKEN_EXPIRED);
        } catch (JwtException | IllegalArgumentException e) {
            throw BizException.of(ErrorCode.UNAUTHORIZED);
        }
        String sid = c.get("sid", String.class);
        String signKey = kv.hget("sess:" + sid, "signKey");
        if (signKey == null) throw BizException.of(ErrorCode.UNAUTHORIZED); // 已退出或被踢
        return new Session(Long.parseLong(c.getSubject()), sid, signKey);
    }

    public void logout(String sid, long uid) {
        kv.delete("sess:" + sid);
        kv.srem("usess:" + uid, sid);
    }

    public void kickAll(long uid) {
        Set<String> sids = kv.smembers("usess:" + uid);
        sids.forEach(s -> kv.delete("sess:" + s));
        kv.delete("usess:" + uid);
    }

    /** 时间戳在窗口内 + 随机数首次出现（SET NX），否则视为重放 */
    public void checkReplay(String ts, String nonce) {
        long t;
        try {
            t = Long.parseLong(ts);
        } catch (Exception e) {
            throw BizException.of(ErrorCode.BAD_SIGNATURE);
        }
        if (Math.abs(System.currentTimeMillis() - t) > props.signWindowSec() * 1000) throw BizException.of(ErrorCode.REPLAY);
        if (nonce == null || !nonce.matches("[A-Za-z0-9]{8,48}")) throw BizException.of(ErrorCode.BAD_SIGNATURE);
        if (!kv.setIfAbsent("nonce:" + nonce, "1", Duration.ofSeconds(props.signWindowSec() * 2))) throw BizException.of(ErrorCode.REPLAY);
    }

}
