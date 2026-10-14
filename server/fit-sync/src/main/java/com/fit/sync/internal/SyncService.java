package com.fit.sync.internal;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fit.common.crypto.CryptoService;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.event.UserDeletedEvent;
import com.fit.common.limits.Limits;
import com.fit.common.util.Json;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;

/**
 * 第一阶段的云端同步：整份数据快照，AES-GCM 加密后存库（数据库被拖走也看不到明文健康数据）。
 * 第二阶段换成按训练 / 饮食 / 身体拆分的接口后，这里只保留做整体备份。
 */
@Service
public class SyncService {
    private final UserSnapshotMapper mapper;
    private final CryptoService crypto;
    private final Limits limits;

    public SyncService(UserSnapshotMapper mapper, CryptoService crypto, Limits limits) {
        this.mapper = mapper;
        this.crypto = crypto;
        this.limits = limits;
    }

    public record Snapshot(int version, String data, LocalDateTime updatedAt) {}

    public void push(long userId, int version, String data) {
        if (data == null || data.isBlank()) throw BizException.of(ErrorCode.BAD_REQUEST);
        int size = data.getBytes(StandardCharsets.UTF_8).length;
        if (size > limits.max("sync.snapshot", 2L << 20)) throw BizException.of(ErrorCode.TOO_LARGE);
        try {
            Json.M.readTree(data); // 只接受合法 JSON
        } catch (Exception e) {
            throw new BizException(ErrorCode.BAD_REQUEST, "数据格式不对");
        }
        UserSnapshot s = mapper.selectById(userId);
        boolean exists = s != null;
        if (!exists) { s = new UserSnapshot(); s.setUserId(userId); }
        s.setVersion(version);
        s.setDataEnc(crypto.encrypt(data));
        s.setSize(size);
        s.setUpdatedAt(LocalDateTime.now());
        if (exists) mapper.updateById(s); else mapper.insert(s);
    }

    public Snapshot pull(long userId) {
        UserSnapshot s = mapper.selectById(userId);
        return s == null ? null : new Snapshot(s.getVersion(), crypto.decrypt(s.getDataEnc()), s.getUpdatedAt());
    }

    @EventListener
    public void onUserDeleted(UserDeletedEvent e) {
        mapper.delete(new QueryWrapper<UserSnapshot>().eq("user_id", e.userId()));
    }
}
