package com.errand.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.errand.common.BizException;
import com.errand.entity.User;
import com.errand.mapper.UserMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class UserService {
    @Autowired
    private UserMapper userMapper;

    public List<Map<String, Object>> search(String keyword) {
        String kw = keyword == null ? "" : keyword.trim();
        if (kw.length() < 2) throw new BizException(400, "请输入至少 2 个字符");
        List<User> users = userMapper.selectList(new LambdaQueryWrapper<User>()
            .and(w -> w.like(User::getPhone, kw).or().like(User::getNickname, kw))
            .last("LIMIT 20"));
        return users.stream().map(this::toBrief).collect(Collectors.toList());
    }

    public Map<String, Object> updateRole(Long userId, String role) {
        if (!"runner".equals(role) && !"user".equals(role)) throw new BizException(400, "角色不合法");
        User user = userMapper.selectById(userId);
        if (user == null) throw new BizException(404, "用户不存在");
        if ("admin".equals(user.getRole())) throw new BizException(400, "不能修改管理员角色");

        User patch = new User();
        patch.setId(userId);
        patch.setRole(role);
        userMapper.updateById(patch);

        user.setRole(role);
        return toBrief(user);
    }

    private Map<String, Object> toBrief(User user) {
        Map<String, Object> brief = new LinkedHashMap<>();
        brief.put("id", user.getId());
        brief.put("nickname", user.getNickname());
        brief.put("phone", user.getPhone());
        brief.put("role", user.getRole());
        brief.put("rating", user.getRating());
        brief.put("ratingCount", user.getRatingCount());
        return brief;
    }
}
