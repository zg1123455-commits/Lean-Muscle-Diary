package com.leanmuscle.fitness.security;

import java.lang.annotation.*;

/** 后台接口所需的权限点（AdminPermission.code）。后台接口没有标注的一律拒绝。 */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface RequirePermission {
    String value();
}
