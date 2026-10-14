package com.fit.admin.security;

import java.lang.annotation.*;

/** 标在后台写操作上：执行后记一条审计日志（谁、什么时候、做了什么、参数摘要） */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface Audit {
    String value();
}
