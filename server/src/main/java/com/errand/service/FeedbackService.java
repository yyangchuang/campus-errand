package com.errand.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.errand.common.BizException;
import com.errand.entity.Feedback;
import com.errand.entity.Order;
import com.errand.entity.User;
import com.errand.mapper.FeedbackMapper;
import com.errand.mapper.OrderMapper;
import com.errand.mapper.UserMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
public class FeedbackService {

    @Autowired private FeedbackMapper feedbackMapper;
    @Autowired private OrderMapper orderMapper;
    @Autowired private UserMapper userMapper;

    public Feedback create(Long userId, Feedback input) {
        String content = input.getContent() == null ? "" : input.getContent().trim();
        if (content.isEmpty()) throw new BizException(400, "请填写问题或建议内容");
        if (content.length() > 1000) throw new BizException(400, "内容不能超过1000个字符");
        if (!"help".equals(input.getType()) && !"feedback".equals(input.getType())) throw new BizException(400, "反馈类型不正确");

        String orderId = input.getOrderId() == null ? null : input.getOrderId().trim();
        if (orderId != null && !orderId.isEmpty()) {
            Order order = orderMapper.selectOne(new LambdaQueryWrapper<Order>()
                .eq(Order::getId, orderId)
                .eq(Order::getUserId, userId));
            if (order == null) throw new BizException(404, "关联订单不存在");
        } else {
            orderId = null;
        }

        User user = userMapper.selectById(userId);
        Feedback feedback = new Feedback();
        feedback.setUserId(userId);
        feedback.setUserName(user == null ? "用户" : user.getNickname());
        feedback.setOrderId(orderId);
        feedback.setType(input.getType());
        feedback.setContent(content);
        String contact = input.getContact() == null ? "" : input.getContact().trim();
        feedback.setContact(contact.isEmpty() && user != null ? user.getPhone() : contact);
        feedback.setStatus("pending");
        feedbackMapper.insert(feedback);
        return feedback;
    }

    public List<Feedback> getMine(Long userId) {
        return feedbackMapper.selectList(new LambdaQueryWrapper<Feedback>()
            .eq(Feedback::getUserId, userId)
            .orderByDesc(Feedback::getCreatedAt));
    }

    public List<Feedback> getAll() {
        return feedbackMapper.selectList(new LambdaQueryWrapper<Feedback>()
            .orderByAsc(Feedback::getStatus)
            .orderByDesc(Feedback::getCreatedAt));
    }

    public void reply(Long id, Long adminId, Map<String, String> body) {
        User admin = userMapper.selectById(adminId);
        if (admin == null || !"admin".equals(admin.getRole())) throw new BizException(403, "仅管理员可处理反馈");
        String reply = body.get("reply") == null ? "" : body.get("reply").trim();
        if (reply.isEmpty()) throw new BizException(400, "请填写处理回复");
        if (reply.length() > 1000) throw new BizException(400, "回复不能超过1000个字符");
        Feedback feedback = feedbackMapper.selectById(id);
        if (feedback == null) throw new BizException(404, "反馈不存在");

        int updated = feedbackMapper.update(null, new LambdaUpdateWrapper<Feedback>()
            .eq(Feedback::getId, id)
            .eq(Feedback::getStatus, "pending")
            .set(Feedback::getStatus, "resolved")
            .set(Feedback::getReply, reply)
            .set(Feedback::getHandledBy, adminId)
            .set(Feedback::getHandledAt, LocalDateTime.now()));
        if (updated == 0) throw new BizException(409, "该反馈已被处理");
    }
}
