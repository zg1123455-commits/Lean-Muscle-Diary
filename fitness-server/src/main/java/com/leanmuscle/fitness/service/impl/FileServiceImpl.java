package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.leanmuscle.fitness.client.storage.ObjectStorage;
import com.leanmuscle.fitness.common.constant.FilePurpose;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.util.FileTypeUtils;
import com.leanmuscle.fitness.common.util.HashUtils;
import com.leanmuscle.fitness.common.util.RateLimiter;
import com.leanmuscle.fitness.entity.FileObject;
import com.leanmuscle.fitness.mapper.FileObjectMapper;
import com.leanmuscle.fitness.service.FileService;
import com.leanmuscle.fitness.service.LimitService;
import com.leanmuscle.fitness.vo.admin.FileVO;
import com.leanmuscle.fitness.vo.app.FileUploadVO;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class FileServiceImpl implements FileService {
    private final FileObjectMapper fileObjectMapper;
    private final LimitService limitService;
    private final RateLimiter rateLimiter;
    private final ObjectStorage storage;

    @Override
    public FileUploadVO upload(long userId, String purpose, byte[] data) {
        Set<String> allowed = FilePurpose.ALLOWED_TYPES.get(purpose);
        if (allowed == null) throw new BizException(ErrorCode.BAD_REQUEST, "未知的文件用途");
        if (!rateLimiter.tryAcquire("upload:" + userId, 30, 3600)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
        if (data.length == 0 || data.length > limitService.max("file." + purpose, 5L << 20)) throw BizException.of(ErrorCode.TOO_LARGE);
        String type = FileTypeUtils.sniff(data); // 按文件头判断真实类型，不信任扩展名
        if (type == null || !allowed.contains(type)) throw BizException.of(ErrorCode.FILE_TYPE);
        if ("image/jpeg".equals(type)) data = FileTypeUtils.stripJpegMeta(data); // 去掉 EXIF（含拍摄位置）

        FileObject f = new FileObject();
        f.setUserId(userId);
        f.setPurpose(purpose);
        f.setContentType(type);
        f.setSize((long) data.length);
        f.setSha256(HashUtils.sha256Hex(data));
        f.setObjectKey(purpose + "/" + LocalDate.now() + "/" + HashUtils.randomHex(16) + "." + FileTypeUtils.ext(type));
        try {
            storage.put(f.getObjectKey(), data, type);
        } catch (Exception e) {
            log.error("写入文件存储失败", e);
            throw BizException.of(ErrorCode.INTERNAL);
        }
        fileObjectMapper.insert(f);
        String id = String.valueOf(f.getId());
        return new FileUploadVO(id, getUrl(id));
    }

    private FileObject requireFile(String id) {
        if (id == null || !id.matches("\\d{1,19}")) throw BizException.of(ErrorCode.NOT_FOUND);
        FileObject f = fileObjectMapper.selectById(Long.parseLong(id));
        if (f == null) throw BizException.of(ErrorCode.NOT_FOUND);
        return f;
    }

    @Override
    public void requireOwned(String fileId, long userId, String purpose) {
        FileObject f = requireFile(fileId);
        if (f.getUserId() == null || f.getUserId() != userId || !f.getPurpose().equals(purpose)) throw BizException.of(ErrorCode.NOT_FOUND);
    }

    @Override
    public String getUrl(String fileId) {
        FileObject f = requireFile(fileId);
        try {
            return storage.signedUrl(f.getObjectKey());
        } catch (Exception e) {
            throw BizException.of(ErrorCode.INTERNAL);
        }
    }

    @Override
    public byte[] read(String fileId) {
        FileObject f = requireFile(fileId);
        try {
            return storage.get(f.getObjectKey());
        } catch (Exception e) {
            throw BizException.of(ErrorCode.INTERNAL);
        }
    }

    @Override
    public FileVO getMeta(String fileId) {
        return toVO(requireFile(fileId));
    }

    @Override
    public PageResult<FileVO> page(int page, int size, String purpose, Long userId) {
        LambdaQueryWrapper<FileObject> q = new LambdaQueryWrapper<FileObject>().orderByDesc(FileObject::getId);
        if (purpose != null && !purpose.isBlank()) q.eq(FileObject::getPurpose, purpose);
        if (userId != null) q.eq(FileObject::getUserId, userId);
        Page<FileObject> p = fileObjectMapper.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(FileServiceImpl::toVO).toList());
    }

    @Override
    public void delete(String fileId) {
        remove(requireFile(fileId));
    }

    @Override
    public void deleteByUser(long userId) {
        fileObjectMapper.selectList(new LambdaQueryWrapper<FileObject>().eq(FileObject::getUserId, userId)).forEach(this::remove);
    }

    private void remove(FileObject f) {
        storage.remove(f.getObjectKey());
        fileObjectMapper.deleteById(f.getId());
    }

    private static FileVO toVO(FileObject f) {
        return new FileVO(String.valueOf(f.getId()), f.getUserId(), f.getPurpose(), f.getContentType(), f.getSize(), f.getCreatedAt());
    }
}
