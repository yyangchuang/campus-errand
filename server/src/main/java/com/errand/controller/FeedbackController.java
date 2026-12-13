package com.errand.controller;

import com.errand.common.BizException;
import com.errand.common.Result;
import com.errand.entity.Feedback;
import com.errand.service.FeedbackService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/feedback")
public class FeedbackController {

    @Autowired private FeedbackService feedbackService;

    @PostMapping
    public Result<Feedback> create(@RequestBody Feedback feedback, HttpServletRequest request) {
        return Result.ok(feedbackService.create(userId(request), feedback));
    }

    @GetMapping("/mine")
    public Result<List<Feedback>> mine(HttpServletRequest request) {
        return Result.ok(feedbackService.getMine(userId(request)));
    }

    @GetMapping("/admin")
    public Result<List<Feedback>> all(HttpServletRequest request) {
        requireAdmin(request);
        return Result.ok(feedbackService.getAll());
    }

    @PostMapping("/{id}/reply")
    public Result<?> reply(@PathVariable Long id, @RequestBody Map<String, String> body, HttpServletRequest request) {
        feedbackService.reply(id, userId(request), body);
        return Result.ok();
    }

    private Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }

    private void requireAdmin(HttpServletRequest request) {
        if (!"admin".equals(request.getAttribute("role"))) throw new BizException(403, "仅管理员可查看反馈");
    }
}
