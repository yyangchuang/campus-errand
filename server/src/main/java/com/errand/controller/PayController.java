package com.errand.controller;

import com.errand.common.BizException;
import com.errand.common.Result;
import com.errand.service.OrderService;
import com.errand.service.WechatPayService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/pay")
public class PayController {

    @Autowired private WechatPayService wechatPayService;
    @Autowired private OrderService orderService;

    /** 客户端查询是否已启用真实微信支付 */
    @GetMapping("/config")
    public Result<Map<String, Object>> config() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("enabled", wechatPayService.isEnabled());
        return Result.ok(data);
    }

    /** JSAPI 下单，返回 wx.requestPayment 所需参数 */
    @PostMapping("/prepay")
    public Result<Map<String, String>> prepay(@RequestBody Map<String, String> body, HttpServletRequest request) {
        Long userId = (Long) request.getAttribute("userId");
        String orderId = body == null ? null : body.get("orderId");
        if (orderId == null || orderId.isBlank()) throw new BizException(400, "缺少订单号");
        return Result.ok(orderService.prepay(orderId, userId));
    }

    /** 微信支付结果回调：验签 + 解密 + 幂等更新订单 */
    @PostMapping("/notify")
    public Map<String, String> notify(@RequestBody(required = false) String body, HttpServletRequest request) {
        Map<String, String> headers = new LinkedHashMap<>();
        headers.put("wechatpay-timestamp", request.getHeader("Wechatpay-Timestamp"));
        headers.put("wechatpay-nonce", request.getHeader("Wechatpay-Nonce"));
        headers.put("wechatpay-signature", request.getHeader("Wechatpay-Signature"));
        headers.put("wechatpay-serial", request.getHeader("Wechatpay-Serial"));
        try {
            Map<String, Object> result = wechatPayService.parseNotify(headers, body == null ? "" : body);
            if ("SUCCESS".equals(result.get("tradeState"))) {
                orderService.markPaid((String) result.get("outTradeNo"), (String) result.get("transactionId"));
            }
            return Map.of("code", "SUCCESS", "message", "成功");
        } catch (BizException e) {
            log.warn("微信支付回调处理失败: {}", e.getMessage());
            return Map.of("code", "FAIL", "message", e.getMessage() == null ? "处理失败" : e.getMessage());
        }
    }
}
