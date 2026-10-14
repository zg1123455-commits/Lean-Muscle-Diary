package com.fit.file.internal;

/** 对象存储后端：MinIO（自建 / Docker 部署）或微信云托管对象存储（fit.storage=tcb） */
public interface ObjectStorage {
    /** 服务端直接写入（MinIO 用）；云托管存储由小程序 wx.cloud.uploadFile 直传，这里不支持 */
    void put(String key, byte[] data, String contentType);

    byte[] get(String key);

    /** 短时有效的下载地址 */
    String signedUrl(String key);

    void remove(String key);

    /** 是否由客户端直传（true 时走「登记」接口而不是服务端上传） */
    boolean clientUpload();
}
