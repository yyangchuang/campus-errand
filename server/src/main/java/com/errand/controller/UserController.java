package com.errand.controller;

import com.errand.common.BizException;
import com.errand.common.Result;
import com.errand.entity.User;
import com.errand.mapper.UserMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/user")
public class UserController {
    @Autowired
    private UserMapper userMapper;

    @GetMapping("/me")
    public Result<User> me(HttpServletRequest httpReq) {
        Long userId = (Long) httpReq.getAttribute("userId");
        User user = userMapper.selectById(userId);
        if (user == null) throw new BizException(401, "账号不存在");
        return Result.ok(user);
    }
}
