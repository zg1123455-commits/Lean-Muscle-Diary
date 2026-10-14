package com.fit.file.internal;

import com.baomidou.mybatisplus.annotation.TableName;
import com.fit.common.data.BaseEntity;

@TableName("file_object")
public class FileObject extends BaseEntity {
    private Long userId;
    private String purpose;
    private String objectKey;
    private String contentType;
    private Long size;
    private String sha256;

    public Long getUserId() { return userId; }
    public void setUserId(Long v) { userId = v; }
    public String getPurpose() { return purpose; }
    public void setPurpose(String v) { purpose = v; }
    public String getObjectKey() { return objectKey; }
    public void setObjectKey(String v) { objectKey = v; }
    public String getContentType() { return contentType; }
    public void setContentType(String v) { contentType = v; }
    public Long getSize() { return size; }
    public void setSize(Long v) { size = v; }
    public String getSha256() { return sha256; }
    public void setSha256(String v) { sha256 = v; }
}
