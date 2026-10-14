package com.fit.file.web;

import com.fit.file.internal.FileTypes;
import com.fit.file.internal.LocalStorage;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 本地存储的签名下载（仅 fit.storage=local 时存在） */
@RestController
@ConditionalOnProperty(name = "fit.storage", havingValue = "local")
public class LocalFileController {
    private final LocalStorage storage;

    public LocalFileController(LocalStorage storage) {
        this.storage = storage;
    }

    @GetMapping("/files/**")
    public ResponseEntity<byte[]> get(HttpServletRequest req, @RequestParam("e") long exp, @RequestParam("s") String sig) {
        String key = req.getRequestURI().substring("/files/".length());
        if (!storage.verify(key, exp, sig)) return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        byte[] b;
        try {
            b = storage.get(key);
        } catch (Exception e) {
            return ResponseEntity.notFound().build();
        }
        String type = FileTypes.sniff(b);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(type == null ? "application/octet-stream" : type)).body(b);
    }
}
