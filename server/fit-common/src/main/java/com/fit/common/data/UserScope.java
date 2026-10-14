package com.fit.common.data;

import com.baomidou.mybatisplus.extension.plugins.handler.TenantLineHandler;
import com.fit.common.security.CurrentUser;
import net.sf.jsqlparser.expression.Expression;
import net.sf.jsqlparser.expression.LongValue;

import java.util.Set;

/**
 * 越权防护：小程序用户的请求里，对「用户自有数据表」的所有 SQL 自动追加 user_id = 当前用户。
 * 管理后台请求（没有小程序用户身份）不受限制，由 RBAC 控制。
 * 新增用户数据表时在 USER_TABLES 里登记。
 */
public class UserScope implements TenantLineHandler {
    public static final Set<String> USER_TABLES = Set.of("user_snapshot", "privacy_consent", "ai_call_log", "workout", "workout_set", "meal", "body_daily");

    @Override
    public Expression getTenantId() {
        return new LongValue(CurrentUser.userId());
    }

    @Override
    public String getTenantIdColumn() {
        return "user_id";
    }

    @Override
    public boolean ignoreTable(String table) {
        return CurrentUser.userIdOrNull() == null || !USER_TABLES.contains(table.replace("`", "").toLowerCase());
    }
}
