package com.errand.controller;

import com.errand.common.BizException;
import com.errand.common.Result;
import com.errand.entity.User;
import com.errand.service.OrderService;
import com.errand.service.WechatSubscribeService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/runner")
public class RunnerController {
    @Autowired private OrderService orderService;
    @Autowired private WechatSubscribeService wechatSubscribeService;

    @GetMapping("/available")
    public Result<List<User>> available(HttpServletRequest httpReq) {
        if (!"admin".equals(httpReq.getAttribute("role"))) throw new BizException(403, "仅管理员可查看跑腿员");
        return Result.ok(orderService.getRunners());
    }

    @GetMapping("/subscribe-config")
    public Result<Map<String, String>> subscribeConfig() {
        return Result.ok(Map.of("templateId", wechatSubscribeService.getDispatchTemplateId()));
    }

    @GetMapping("/income")
    public Result<Map<String, Object>> income(@RequestParam(defaultValue = "week") String period,
                                              HttpServletRequest httpReq) {
        Long runnerId = (Long) httpReq.getAttribute("userId");
        return Result.ok(orderService.getIncome(runnerId, period));
    }
}
