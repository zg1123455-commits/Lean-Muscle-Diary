package com.fit.file.internal;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fit.common.crypto.Hash;
import com.fit.common.data.PageResult;
import com.fit.common.error.BizException;
import com.fit.common.error.ErrorCode;
import com.fit.common.event.UserDeletedEvent;
import com.fit.common.limits.Limits;
import com.fit.common.util.RateLimiter;
import com.fit.file.api.FileApi;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.regex.Pattern;

@Service
public class FileService implements FileApi {
    private static final Logger log = LoggerFactory.getLogger(FileService.class);
    private final FileObjectMapper mapper;
    private final Limits limits;
    private final RateLimiter rate;
    private final ObjectStorage storage;

    public FileService(FileObjectMapper mapper, Limits limits, RateLimiter rate, ObjectStorage storage) {
        this.mapper = mapper;
        this.limits = limits;
        this.rate = rate;
        this.storage = storage;
    }

    public boolean clientUpload() {
        return storage.clientUpload();
    }

    /** 统一校验：用途、频率、大小、真实类型 */
    private String check(long userId, String purpose, byte[] data) {
        var allowed = FileTypes.ALLOWED.get(purpose);
        if (allowed == null) throw new BizException(ErrorCode.BAD_REQUEST, "未知的文件用途");
        if (!rate.tryAcquire("upload:" + userId, 30, 3600)) throw BizException.of(ErrorCode.TOO_MANY_REQUESTS);
        if (data.length == 0 || data.length > limits.max("file." + purpose, 5L << 20)) throw BizException.of(ErrorCode.TOO_LARGE);
        String type = FileTypes.sniff(data);
        if (type == null || !allowed.contains(type)) throw BizException.of(ErrorCode.FILE_TYPE);
        return type;
    }

    /** 服务端上传（MinIO） */
    public FileMeta upload(long userId, String purpose, byte[] data) {
        if (storage.clientUpload()) throw new BizException(ErrorCode.BAD_REQUEST, "请用小程序直传后登记");
        String type = check(userId, purpose, data);
        if ("image/jpeg".equals(type)) data = FileTypes.stripJpegMeta(data);
        FileObject f = new FileObject();
        f.setUserId(userId);
        f.setPurpose(purpose);
        f.setContentType(type);
        f.setSize((long) data.length);
        f.setSha256(Hash.sha256Hex(data));
        f.setObjectKey(purpose + "/" + LocalDate.now() + "/" + Hash.randomHex(16) + "." + FileTypes.ext(type));
        try {
            storage.put(f.getObjectKey(), data, type);
        } catch (Exception e) {
            log.error("写入对象存储失败", e);
            throw BizException.of(ErrorCode.INTERNAL);
        }
        mapper.insert(f);
        return meta(f);
    }

    /**
     * 小程序直传云存储后登记。云路径必须是 u/{本人用户ID}/{用途}/...，防止登记别人的文件；
     * 服务端读回文件按真实类型、大小校验，不合格立即删除。
     */
    public FileMeta register(long userId, String purpose, String fileId) {
        if (!storage.clientUpload()) throw new BizException(ErrorCode.BAD_REQUEST, "当前存储不支持直传");
        if (fileId == null || fileId.length() > 300 || !CLOUD_ID.matcher(fileId).matches() || !fileId.contains("/u/" + userId + "/" + purpose + "/"))
            throw BizException.of(ErrorCode.NOT_FOUND);
        byte[] data;
        try {
            data = storage.get(fileId);
        } catch (Exception e) {
            throw BizException.of(ErrorCode.NOT_FOUND);
        }
        String type;
        try {
            type = check(userId, purpose, data);
        } catch (BizException e) {
            storage.remove(fileId);
            throw e;
        }
        FileObject f = new FileObject();
        f.setUserId(userId);
        f.setPurpose(purpose);
        f.setContentType(type);
        f.setSize((long) data.length);
        f.setSha256(Hash.sha256Hex(data));
        f.setObjectKey(fileId);
        mapper.insert(f);
        return meta(f);
    }

    private static final Pattern CLOUD_ID = Pattern.compile("cloud://[\\w.-]+/u/\\d{1,19}/(avatar|ai|health)/[\\w.-]{1,80}");

    private FileObject load(String id) {
        if (id == null || !id.matches("\\d{1,19}")) throw BizException.of(ErrorCode.NOT_FOUND);
        FileObject f = mapper.selectById(Long.parseLong(id));
        if (f == null) throw BizException.of(ErrorCode.NOT_FOUND);
        return f;
    }

    @Override
    public void requireOwned(String fileId, long userId, String purpose) {
        FileObject f = load(fileId);
        if (f.getUserId() == null || f.getUserId() != userId || !f.getPurpose().equals(purpose)) throw BizException.of(ErrorCode.NOT_FOUND);
    }

    @Override
    public String url(String fileId) {
        FileObject f = load(fileId);
        try {
            return storage.signedUrl(f.getObjectKey());
        } catch (Exception e) {
            throw BizException.of(ErrorCode.INTERNAL);
        }
    }

    @Override
    public byte[] read(String fileId) {
        FileObject f = load(fileId);
        try {
            byte[] b = storage.get(f.getObjectKey());
            return "image/jpeg".equals(f.getContentType()) ? FileTypes.stripJpegMeta(b) : b; // 直传的照片在发给 AI 前去掉 EXIF
        } catch (Exception e) {
            throw BizException.of(ErrorCode.INTERNAL);
        }
    }

    @Override
    public FileMeta meta(String fileId) {
        return meta(load(fileId));
    }

    @Override
    public PageResult<FileMeta> page(int page, int size, String purpose, Long userId) {
        LambdaQueryWrapper<FileObject> q = new LambdaQueryWrapper<FileObject>().orderByDesc(FileObject::getId);
        if (purpose != null && !purpose.isBlank()) q.eq(FileObject::getPurpose, purpose);
        if (userId != null) q.eq(FileObject::getUserId, userId);
        Page<FileObject> p = mapper.selectPage(Page.of(page, Math.min(size, 100)), q);
        return PageResult.of(p, p.getRecords().stream().map(FileService::meta).toList());
    }

    @Override
    public void delete(String fileId) {
        FileObject f = load(fileId);
        remove(f);
    }

    private void remove(FileObject f) {
        storage.remove(f.getObjectKey());
        mapper.deleteById(f.getId());
    }

    @EventListener
    public void onUserDeleted(UserDeletedEvent e) {
        List<FileObject> list = mapper.selectList(new LambdaQueryWrapper<FileObject>().eq(FileObject::getUserId, e.userId()));
        list.forEach(this::remove);
    }

    private static FileMeta meta(FileObject f) {
        return new FileMeta(String.valueOf(f.getId()), f.getUserId(), f.getPurpose(), f.getContentType(), f.getSize(), f.getCreatedAt());
    }
}
