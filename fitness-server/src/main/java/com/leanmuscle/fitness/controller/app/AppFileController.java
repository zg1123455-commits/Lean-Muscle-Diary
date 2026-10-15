package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.service.FileService;
import com.leanmuscle.fitness.vo.app.FileUploadVO;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/** 小程序：上传文件（wx.uploadFile，字段名 file，用途 purpose = avatar / ai / health） */
@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
public class AppFileController {
    private final FileService fileService;

    @PostMapping
    public Result<FileUploadVO> upload(@RequestParam("file") MultipartFile file, @RequestParam("purpose") String purpose) throws IOException {
        return Result.ok(fileService.upload(UserContext.userId(), purpose, file.getBytes()));
    }
}
