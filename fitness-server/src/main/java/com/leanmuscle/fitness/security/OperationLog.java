package com.leanmuscle.fitness.security;

import java.lang.annotation.*;

/** 标在后台写操作（和查看敏感数据）的接口上：执行后记一条审计日志（谁、什么时候、做了什么、参数摘要） */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface OperationLog {
    /** 操作名称，如「封禁用户」 */
    String value();
}
