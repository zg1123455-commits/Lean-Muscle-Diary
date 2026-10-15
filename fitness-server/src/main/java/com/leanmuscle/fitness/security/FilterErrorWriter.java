package com.leanmuscle.fitness.security;

import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.common.util.JsonUtils;
import jakarta.servlet.http.HttpServletResponse;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** 过滤器里拦下的请求（还没进到 Controller，全局异常处理管不到）按统一返回体写出 */
final class FilterErrorWriter {
    private FilterErrorWriter() {}

    static void write(HttpServletResponse res, BizException e) throws IOException {
        res.setStatus(e.code().filterStatus());
        res.setContentType("application/json;charset=UTF-8");
        res.getOutputStream().write(JsonUtils.write(Result.fail(e.code().code, e.getMessage())).getBytes(StandardCharsets.UTF_8));
    }
}
