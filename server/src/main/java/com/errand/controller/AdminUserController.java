package com.errand.controller;

import com.errand.common.BizException;
import com.errand.common.Result;
import com.errand.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {
    @Autowired
    private UserService userService;

    @GetMapping("/search")
    public Result<List<Map<String, Object>>> search(@RequestParam String keyword, HttpServletRequest httpReq) {
        requireAdmin(httpReq);
        return Result.ok(userService.search(keyword));
    }

    @PostMapping("/{id}/role")
    public Result<Map<String, Object>> updateRole(@PathVariable Long id,
                                                  @RequestBody Map<String, String> body,
                                                  HttpServletRequest httpReq) {
        requireAdmin(httpReq);
        return Result.ok(userService.updateRole(id, body.get("role")));
    }

    private void requireAdmin(HttpServletRequest request) {
        if (!"admin".equals(request.getAttribute("role"))) throw new BizException(403, "仅管理员可管理跑腿员");
    }
}
