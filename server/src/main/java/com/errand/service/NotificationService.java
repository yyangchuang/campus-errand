package com.errand.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.errand.entity.Notification;
import com.errand.entity.Order;
import com.errand.entity.User;
import com.errand.mapper.NotificationMapper;
import com.errand.mapper.UserMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class NotificationService {

    @Autowired private NotificationMapper notificationMapper;
    @Autowired private UserMapper userMapper;
    @Autowired private WechatSubscribeService wechatSubscribeService;

    public void notifyOrderUser(Order order, String type, String title, String content) {
        Notification notification = new Notification();
        notification.setUserId(order.getUserId());
        notification.setOrderId(order.getId());
        notification.setType(type);
        notification.setTitle(title);
        notification.setContent(content);
        notification.setIsRead(false);
        notificationMapper.insert(notification);

        User user = userMapper.selectById(order.getUserId());
        if (user != null) wechatSubscribeService.sendUserStatusMessage(user, order, title, content);
    }

    public List<Notification> list(Long userId) {
        return notificationMapper.selectList(new LambdaQueryWrapper<Notification>()
            .eq(Notification::getUserId, userId)
            .orderByDesc(Notification::getCreatedAt)
            .last("LIMIT 50"));
    }

    public long unreadCount(Long userId) {
        return notificationMapper.selectCount(new LambdaQueryWrapper<Notification>()
            .eq(Notification::getUserId, userId)
            .eq(Notification::getIsRead, false));
    }

    public void markRead(Long id, Long userId) {
        notificationMapper.update(null, new LambdaUpdateWrapper<Notification>()
            .eq(Notification::getId, id)
            .eq(Notification::getUserId, userId)
            .set(Notification::getIsRead, true));
    }

    public void markAllRead(Long userId) {
        notificationMapper.update(null, new LambdaUpdateWrapper<Notification>()
            .eq(Notification::getUserId, userId)
            .eq(Notification::getIsRead, false)
            .set(Notification::getIsRead, true));
    }
}
