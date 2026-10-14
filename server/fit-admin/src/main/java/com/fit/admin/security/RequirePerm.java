package com.fit.admin.security;

import java.lang.annotation.*;

/** 接口所需权限点（Perm.code） */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface RequirePerm {
    String value();
}
