package com.fit.body.web;

import com.fit.body.api.BodyDayDto;
import com.fit.body.internal.BodyService;
import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/body")
public class BodyController {
    private final BodyService body;

    public BodyController(BodyService body) {
        this.body = body;
    }

    @GetMapping
    public ApiResult<List<BodyDayDto>> list(@RequestParam(defaultValue = "120") int days) {
        return ApiResult.ok(body.list(CurrentUser.userId(), days));
    }

    @PutMapping
    public ApiResult<Void> put(@RequestBody @Valid BodyDayDto d) {
        body.put(CurrentUser.userId(), d);
        return ApiResult.ok();
    }
}
