package com.leanmuscle.fitness.service.impl;

import com.leanmuscle.fitness.common.cache.KvStore;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.HashUtils;
import com.leanmuscle.fitness.config.properties.AuthProperties;
import com.leanmuscle.fitness.service.TokenService;
import com.leanmuscle.fitness.vo.app.TokenVO;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Duration;
import java.util.Base64;
import java.util.Date;
import java.util.Map;

@Service
public class TokenServiceImpl implements TokenService {
    private final KvStore kv;
    private final AuthProperties props;
    private final SecretKey key;

    public TokenServiceImpl(KvStore kv, AuthProperties props) {
        this.kv = kv;
        this.props = props;
        byte[] k = Base64.getDecoder().decode(props.jwtSecret());
        if (k.length < 32) throw new IllegalStateException("JWT_SECRET 至少 32 字节");
        this.key = Keys.hmacShaKeyFor(k);
    }

    @Override
    public TokenVO issue(long uid) {
        String sid = HashUtils.randomHex(16), signKey = HashUtils.randomHex(32);
        Duration ttl = Duration.ofSeconds(props.refreshTtlSec());
        kv.hset("sess:" + sid, Map.of("uid", String.valueOf(uid), "signKey", signKey), ttl);
        kv.sadd("usess:" + uid, sid, ttl);
        return tokens(uid, sid, signKey);
    }

    private TokenVO tokens(long uid, String sid, String signKey) {
        String refresh = HashUtils.randomHex(32);
        kv.set("refresh:" + HashUtils.sha256Hex(refresh), sid, Duration.ofSeconds(props.refreshTtlSec()));
        long now = System.currentTimeMillis();
        String jwt = Jwts.builder().subject(String.valueOf(uid)).claim("sid", sid).issuedAt(new Date(now))
                .expiration(new Date(now + props.accessTtlSec() * 1000)).signWith(key).compact();
        return new TokenVO(jwt, refresh, signKey, props.accessTtlSec(), uid);
    }

    @Override
    public TokenVO refresh(String refreshToken) {
        if (refreshToken == null || !refreshToken.matches("[0-9a-f]{64}")) throw BizException.of(ErrorCode.UNAUTHORIZED);
        String sid = kv.getAndDelete("refresh:" + HashUtils.sha256Hex(refreshToken));
        if (sid == null) throw BizException.of(ErrorCode.UNAUTHORIZED);
        Map<String, String> s = kv.hgetAll("sess:" + sid);
        if (s.isEmpty()) throw BizException.of(ErrorCode.UNAUTHORIZED);
        long uid = Long.parseLong(s.get("uid"));
        kv.expire("sess:" + sid, Duration.ofSeconds(props.refreshTtlSec()));
        return tokens(uid, sid, s.get("signKey")); // 签名密钥不变
    }

    @Override
    public Session verify(String bearer) {
        if (bearer == null || !bearer.startsWith("Bearer ")) throw BizException.of(ErrorCode.UNAUTHORIZED);
        Claims c;
        try {
            c = Jwts.parser().verifyWith(key).build().parseSignedClaims(bearer.substring(7)).getPayload();
        } catch (ExpiredJwtException e) {
            throw BizException.of(ErrorCode.TOKEN_EXPIRED);
        } catch (JwtException | IllegalArgumentException e) {
            throw BizException.of(ErrorCode.UNAUTHORIZED);
        }
        String sid = c.get("sid", String.class);
        String signKey = kv.hget("sess:" + sid, "signKey");
        if (signKey == null) throw BizException.of(ErrorCode.UNAUTHORIZED); // 已退出或被踢
        return new Session(Long.parseLong(c.getSubject()), sid, signKey);
    }

    @Override
    public void logout(String sid, long uid) {
        kv.delete("sess:" + sid);
        kv.srem("usess:" + uid, sid);
    }

    @Override
    public void kickAll(long uid) {
        kv.smembers("usess:" + uid).forEach(s -> kv.delete("sess:" + s));
        kv.delete("usess:" + uid);
    }

    @Override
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
