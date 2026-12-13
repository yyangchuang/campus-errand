package com.errand.controller;

import com.errand.common.BizException;
import com.errand.common.Result;
import com.errand.dto.req.CreateOrderReq;
import com.errand.entity.Order;
import com.errand.entity.OrderRating;
import com.errand.service.OrderService;
import com.errand.service.RatingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    @Autowired private OrderService orderService;
    @Autowired private RatingService ratingService;

    @PostMapping
    public Result<Order> create(@Valid @RequestBody CreateOrderReq req,
                                HttpServletRequest httpReq) {
        Long userId = (Long) httpReq.getAttribute("userId");
        return Result.ok(orderService.create(userId, req));
    }

    @GetMapping("/pending")
    public Result<List<Order>> pending(HttpServletRequest httpReq) {
        if (!"admin".equals(httpReq.getAttribute("role"))) throw new BizException(403, "仅管理员可查看待派单池");
        return Result.ok(orderService.getPending());
    }

    @GetMapping("/mine")
    public Result<List<Order>> mine(HttpServletRequest httpReq) {
        Long userId = (Long) httpReq.getAttribute("userId");
        String role = (String) httpReq.getAttribute("role");
        if ("admin".equals(role)) return Result.ok(orderService.getAll());
        if ("runner".equals(role)) return Result.ok(orderService.getByRunner(userId));
        return Result.ok(orderService.getByUser(userId));
    }

    @GetMapping("/{id}")
    public Result<Map<String, Object>> detail(@PathVariable String id, HttpServletRequest httpReq) {
        Long userId = (Long) httpReq.getAttribute("userId");
        String role = (String) httpReq.getAttribute("role");
        return Result.ok(orderService.getDetail(id, userId, role));
    }

    @PostMapping("/{id}/assign")
    public Result<?> assign(@PathVariable String id,
                            @RequestBody Map<String, Long> body,
                            HttpServletRequest httpReq) {
        Long runnerId = body.get("runnerId");
        if (runnerId == null) throw new BizException(400, "请选择跑腿员");
        Long adminId = (Long) httpReq.getAttribute("userId");
        orderService.assign(id, runnerId, adminId);
        return Result.ok();
    }

    @PostMapping("/{id}/return")
    public Result<?> returnOrder(@PathVariable String id, HttpServletRequest httpReq) {
        Long runnerId = (Long) httpReq.getAttribute("userId");
        orderService.returnOrder(id, runnerId);
        return Result.ok();
    }

    @PostMapping("/{id}/pickup")
    public Result<?> pickup(@PathVariable String id, HttpServletRequest httpReq) {
        Long runnerId = (Long) httpReq.getAttribute("userId");
        orderService.pickup(id, runnerId);
        return Result.ok();
    }

    @PostMapping("/{id}/deliver")
    public Result<?> deliver(@PathVariable String id,
                             @RequestBody(required = false) Map<String, String> body,
                             HttpServletRequest httpReq) {
        Long runnerId = (Long) httpReq.getAttribute("userId");
        String proof = body != null ? body.get("proof") : null;
        orderService.deliver(id, runnerId, proof);
        return Result.ok();
    }

    @PostMapping("/{id}/confirm")
    public Result<?> confirm(@PathVariable String id, HttpServletRequest httpReq) {
        Long userId = (Long) httpReq.getAttribute("userId");
        orderService.confirm(id, userId);
        return Result.ok();
    }

    @PostMapping("/{id}/rating")
    public Result<OrderRating> rate(@PathVariable String id,
                                    @RequestBody Map<String, Object> body,
                                    HttpServletRequest httpReq) {
        Long userId = (Long) httpReq.getAttribute("userId");
        return Result.ok(ratingService.create(id, userId, body));
    }

    @PostMapping("/{id}/cancel")
    public Result<?> cancel(@PathVariable String id, HttpServletRequest httpReq) {
        Long userId = (Long) httpReq.getAttribute("userId");
        String role = (String) httpReq.getAttribute("role");
        orderService.cancel(id, userId, role);
        return Result.ok();
    }
}
