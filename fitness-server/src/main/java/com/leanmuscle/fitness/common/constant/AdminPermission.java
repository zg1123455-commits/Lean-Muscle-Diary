package com.leanmuscle.fitness.common.constant;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;

/** 后台权限点（按钮级）。角色 = 若干权限点的集合，在「管理员与角色」页配置。 */
public enum AdminPermission {
    DASHBOARD_READ("dashboard:read", "看数据看板"),
    USER_READ("user:read", "查看用户"),
    USER_WRITE("user:write", "封禁 / 解封用户"),
    PRIVACY_READ("privacy:read", "查看协议与同意记录"),
    PRIVACY_WRITE("privacy:write", "发布新版协议"),
    AI_READ("ai:read", "查看 AI 配置与调用日志"),
    AI_WRITE("ai:write", "修改 AI 服务商、场景、提示词"),
    CONFIG_READ("config:read", "查看系统参数"),
    CONFIG_WRITE("config:write", "修改系统参数与边界值"),
    FLAG_WRITE("flag:write", "修改功能开关"),
    NOTICE_WRITE("notice:write", "发布公告"),
    FEEDBACK_WRITE("feedback:write", "查看和处理意见反馈"),
    CATALOG_WRITE("catalog:write", "维护动作库、食物库"),
    FILE_READ("file:read", "查看用户上传文件"),
    FILE_WRITE("file:write", "删除文件"),
    AUDIT_READ("audit:read", "查看审计日志"),
    ADMIN_WRITE("admin:write", "管理后台账号和角色");

    public final String code;
    public final String label;

    AdminPermission(String code, String label) {
        this.code = code;
        this.label = label;
    }

    public static Map<String, String> catalog() {
        Map<String, String> m = new LinkedHashMap<>();
        Arrays.stream(values()).forEach(p -> m.put(p.code, p.label));
        return m;
    }
}
