package com.fit.file.web;

import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import com.fit.file.api.FileApi;
import com.fit.file.internal.FileService;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/files")
public class FileController {
    private final FileService files;

    public FileController(FileService files) {
        this.files = files;
    }

    public record RegisterReq(@jakarta.validation.constraints.NotBlank String fileId, @jakarta.validation.constraints.Pattern(regexp = "avatar|ai|health") String purpose) {}

    /** 云托管：小程序 wx.cloud.uploadFile 直传后登记 */
    @PostMapping("/register")
    public ApiResult<Map<String, String>> register(@RequestBody @jakarta.validation.Valid RegisterReq req) {
        FileApi.FileMeta m = files.register(CurrentUser.userId(), req.purpose(), req.fileId());
        return ApiResult.ok(Map.of("id", m.id()));
    }

    @PostMapping
    public ApiResult<Map<String, String>> upload(@RequestParam("file") MultipartFile file, @RequestParam("purpose") String purpose) throws IOException {
        FileApi.FileMeta m = files.upload(CurrentUser.userId(), purpose, file.getBytes());
        return ApiResult.ok(Map.of("id", m.id(), "url", files.url(m.id())));
    }
}
