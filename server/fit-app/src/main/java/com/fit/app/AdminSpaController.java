package com.fit.app;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * 管理后台页面和接口同一个服务（微信云托管只部署一个服务）：静态文件在 classpath:/static/admin/，
 * 前端路由（/admin/users 等）回落到 index.html；/admin/api/** 不受影响。
 */
@Controller
public class AdminSpaController {
    @GetMapping({"/admin", "/admin/", "/admin/{p:^(?!api$|assets$)[^.]*}", "/admin/{p:^(?!api$|assets$)[^.]*}/{q:[^.]*}"})
    public String index() {
        return "forward:/admin/index.html";
    }
}
