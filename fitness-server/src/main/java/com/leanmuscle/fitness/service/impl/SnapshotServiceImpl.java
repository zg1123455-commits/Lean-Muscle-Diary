package com.leanmuscle.fitness.service.impl;

import com.leanmuscle.fitness.common.crypto.CryptoService;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.util.JsonUtils;
import com.leanmuscle.fitness.entity.UserSnapshot;
import com.leanmuscle.fitness.mapper.UserSnapshotMapper;
import com.leanmuscle.fitness.service.LimitService;
import com.leanmuscle.fitness.service.SnapshotService;
import com.leanmuscle.fitness.vo.app.SnapshotVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class SnapshotServiceImpl implements SnapshotService {
    private final UserSnapshotMapper userSnapshotMapper;
    private final CryptoService crypto;
    private final LimitService limitService;

    @Override
    public void push(long userId, int version, String data) {
        if (data == null || data.isBlank()) throw BizException.of(ErrorCode.BAD_REQUEST);
        int size = data.getBytes(StandardCharsets.UTF_8).length;
        if (size > limitService.max("sync.snapshot", 2L << 20)) throw BizException.of(ErrorCode.TOO_LARGE);
        try {
            JsonUtils.M.readTree(data); // 只接受合法 JSON
        } catch (Exception e) {
            throw new BizException(ErrorCode.BAD_REQUEST, "数据格式不对");
        }
        UserSnapshot s = userSnapshotMapper.selectById(userId);
        boolean exists = s != null;
        if (!exists) {
            s = new UserSnapshot();
            s.setUserId(userId);
        }
        s.setVersion(version);
        s.setDataEnc(crypto.encrypt(data));
        s.setSize(size);
        s.setUpdatedAt(LocalDateTime.now());
        if (exists) userSnapshotMapper.updateById(s);
        else userSnapshotMapper.insert(s);
    }

    @Override
    public SnapshotVO pull(long userId) {
        UserSnapshot s = userSnapshotMapper.selectById(userId);
        return s == null ? null : new SnapshotVO(s.getVersion(), crypto.decrypt(s.getDataEnc()), s.getUpdatedAt());
    }

    @Override
    public void deleteByUser(long userId) {
        userSnapshotMapper.deleteById(userId);
    }
}
