package com.errand.config;

import com.errand.common.BizException;
import com.errand.entity.User;
import com.errand.mapper.UserMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class AuthInterceptor implements HandlerInterceptor {
    @Autowired
    private JwtUtil jwtUtil;
    @Autowired
    private UserMapper userMapper;

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        String token = req.getHeader("Authorization");
        if (token != null && token.startsWith("Bearer ")) {
            token = token.substring(7);
            Long userId;
            String openid;
            try {
                userId = jwtUtil.getUserId(token);
                openid = jwtUtil.getOpenid(token);
            } catch (Exception e) {
                throw new BizException(401, "登录已过期，请重新登录");
            }
            User user = userMapper.selectById(userId);
            if (user == null) throw new BizException(401, "账号不存在");
            req.setAttribute("userId", userId);
            req.setAttribute("openid", openid);
            req.setAttribute("role", user.getRole());
            return true;
        }
        throw new BizException(401, "未登录");
    }
}
