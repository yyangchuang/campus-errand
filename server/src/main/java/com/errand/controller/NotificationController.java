package com.errand.controller;

import com.errand.common.Result;
import com.errand.entity.Notification;
import com.errand.service.NotificationService;
import com.errand.service.WechatSubscribeService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    @Autowired private NotificationService notificationService;
    @Autowired private WechatSubscribeService wechatSubscribeService;

    @GetMapping
    public Result<List<Notification>> list(HttpServletRequest request) {
        return Result.ok(notificationService.list(userId(request)));
    }

    @GetMapping("/unread-count")
    public Result<Map<String, Long>> unreadCount(HttpServletRequest request) {
        return Result.ok(Map.of("count", notificationService.unreadCount(userId(request))));
    }

    @GetMapping("/subscribe-config")
    public Result<Map<String, String>> subscribeConfig() {
        return Result.ok(Map.of("templateId", wechatSubscribeService.getUserStatusTemplateId()));
    }

    @PostMapping("/{id}/read")
    public Result<?> read(@PathVariable Long id, HttpServletRequest request) {
        notificationService.markRead(id, userId(request));
        return Result.ok();
    }

    @PostMapping("/read-all")
    public Result<?> readAll(HttpServletRequest request) {
        notificationService.markAllRead(userId(request));
        return Result.ok();
    }

    private Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }
}
