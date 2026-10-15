package com.leanmuscle.fitness.controller.app;

import com.leanmuscle.fitness.client.storage.LocalStorage;
import com.leanmuscle.fitness.common.util.FileTypeUtils;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 本机开发：本地存储文件的签名下载（只在 fitness.storage.type=local 时存在；服务器上文件由 MinIO 提供） */
@RestController
@RequiredArgsConstructor
@ConditionalOnProperty(name = "fitness.storage.type", havingValue = "local")
public class LocalFileController {
    private final LocalStorage storage;

    @GetMapping("/files/**")
    public ResponseEntity<byte[]> download(HttpServletRequest req, @RequestParam("e") long exp, @RequestParam("s") String sig) {
        String key = req.getRequestURI().substring("/files/".length());
        if (!storage.verify(key, exp, sig)) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        byte[] b;
        try {
            b = storage.get(key);
        } catch (Exception e) {
            return ResponseEntity.notFound().build();
        }
        String type = FileTypeUtils.sniff(b);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(type == null ? "application/octet-stream" : type)).body(b);
    }
}
