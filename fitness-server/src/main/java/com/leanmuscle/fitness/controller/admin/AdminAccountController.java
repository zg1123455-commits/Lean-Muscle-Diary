package com.leanmuscle.fitness.controller.admin;

import com.leanmuscle.fitness.common.context.UserContext;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.common.result.Result;
import com.leanmuscle.fitness.dto.admin.AdminAccountDTO;
import com.leanmuscle.fitness.dto.admin.ResetPasswordDTO;
import com.leanmuscle.fitness.dto.admin.RoleDTO;
import com.leanmuscle.fitness.security.OperationLog;
import com.leanmuscle.fitness.security.RequirePermission;
import com.leanmuscle.fitness.service.AdminAccountService;
import com.leanmuscle.fitness.service.AuditLogService;
import com.leanmuscle.fitness.vo.admin.AdminAccountVO;
import com.leanmuscle.fitness.vo.admin.AuditLogVO;
import com.leanmuscle.fitness.vo.admin.RoleListVO;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** 后台：管理员账号、角色、审计日志 */
@RestController
@RequestMapping("/admin/api/system")
@RequiredArgsConstructor
public class AdminAccountController {
    private final AdminAccountService adminAccountService;
    private final AuditLogService auditLogService;

    @RequirePermission("audit:read")
    @GetMapping("/audits")
    public Result<PageResult<AuditLogVO>> pageAudits(@RequestParam(defaultValue = "1") int page, @RequestParam(defaultValue = "20") int size,
                                                     @RequestParam(required = false) Long adminId, @RequestParam(required = false) String action) {
        return Result.ok(auditLogService.page(page, size, adminId, action));
    }

    @RequirePermission("admin:write")
    @GetMapping("/admins")
    public Result<List<AdminAccountVO>> listAdmins() {
        return Result.ok(adminAccountService.list());
    }

    @RequirePermission("admin:write")
    @OperationLog("新建后台账号")
    @PostMapping("/admins")
    public Result<Void> createAdmin(@RequestBody AdminAccountDTO dto) {
        adminAccountService.create(dto);
        return Result.ok();
    }

    @RequirePermission("admin:write")
    @OperationLog("修改后台账号")
    @PutMapping("/admins/{id}")
    public Result<Void> updateAdmin(@PathVariable long id, @RequestBody AdminAccountDTO dto) {
        adminAccountService.update(id, dto, UserContext.adminId());
        return Result.ok();
    }

    @RequirePermission("admin:write")
    @OperationLog("重置后台账号密码")
    @PostMapping("/admins/{id}/reset-password")
    public Result<Void> resetPassword(@PathVariable long id, @RequestBody @Valid ResetPasswordDTO dto) {
        adminAccountService.resetPassword(id, dto.getPassword());
        return Result.ok();
    }

    @RequirePermission("admin:write")
    @GetMapping("/roles")
    public Result<RoleListVO> listRoles() {
        return Result.ok(adminAccountService.listRoles());
    }

    @RequirePermission("admin:write")
    @OperationLog("保存角色")
    @PutMapping("/roles")
    public Result<Void> saveRole(@RequestBody RoleDTO dto) {
        adminAccountService.saveRole(dto);
        return Result.ok();
    }
}
