package com.errand.service;

import com.alibaba.fastjson.JSON;
import com.alibaba.fastjson.JSONObject;
import com.errand.config.WechatConfig;
import com.errand.entity.Order;
import com.errand.entity.User;
import lombok.extern.slf4j.Slf4j;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import okhttp3.ResponseBody;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.format.DateTimeFormatter;

@Slf4j
@Service
public class WechatSubscribeService {
    private static final MediaType JSON_MEDIA_TYPE = MediaType.get("application/json; charset=utf-8");
    private static final DateTimeFormatter TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    @Autowired private WechatConfig wechatConfig;

    private final OkHttpClient http = new OkHttpClient();
    private String accessToken;
    private long accessTokenExpireAt;

    public String getDispatchTemplateId() {
        return isConfigured() ? wechatConfig.getDispatchTemplateId() : "";
    }

    public String getUserStatusTemplateId() {
        return isUserConfigured() ? wechatConfig.getUserStatusTemplateId() : "";
    }

    public void sendDispatchMessage(User runner, Order order) {
        if (!isConfigured() || runner.getOpenid() == null || runner.getOpenid().isBlank()) return;
        try {
            JSONObject data = new JSONObject();
            data.put("thing1", textValue(order.getId()));
            data.put("thing2", textValue(order.getStationName()));
            data.put("thing3", textValue(order.getAddress()));
            data.put("amount4", numberValue(order.getTotal().toPlainString()));
            data.put("time5", textValue(java.time.LocalDateTime.now().format(TIME_FORMAT)));

            JSONObject body = new JSONObject();
            body.put("touser", runner.getOpenid());
            body.put("template_id", wechatConfig.getDispatchTemplateId());
            body.put("page", "pages/detail/detail?id=" + order.getId());
            body.put("data", data);

            String response = post(
                "https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=" + getAccessToken(),
                body.toJSONString()
            );
            JSONObject result = JSON.parseObject(response);
            if (result.getIntValue("errcode") != 0) {
                log.info("派单订阅消息未送达，保留站内提醒: {}", response);
            }
        } catch (Exception e) {
            log.warn("派单订阅消息发送失败，保留站内提醒: {}", e.getMessage());
        }
    }

    public void sendUserStatusMessage(User user, Order order, String status, String tip) {
        if (!isUserConfigured() || user.getOpenid() == null || user.getOpenid().isBlank()) return;
        try {
            JSONObject data = new JSONObject();
            data.put("thing1", textValue(order.getId()));
            data.put("thing2", textValue(status));
            data.put("thing3", textValue(tip));
            data.put("time4", textValue(java.time.LocalDateTime.now().format(TIME_FORMAT)));

            JSONObject body = new JSONObject();
            body.put("touser", user.getOpenid());
            body.put("template_id", wechatConfig.getUserStatusTemplateId());
            body.put("page", "pages/detail/detail?id=" + order.getId());
            body.put("data", data);

            String response = post(
                "https://api.weixin.qq.com/cgi-bin/message/subscribe/send?access_token=" + getAccessToken(),
                body.toJSONString()
            );
            JSONObject result = JSON.parseObject(response);
            if (result.getIntValue("errcode") != 0) {
                log.info("发单用户订阅消息未送达，保留站内提醒: {}", response);
            }
        } catch (Exception e) {
            log.warn("发单用户订阅消息发送失败，保留站内提醒: {}", e.getMessage());
        }
    }

    private boolean isConfigured() {
        String templateId = wechatConfig.getDispatchTemplateId();
        return hasWechatCredentials() && templateId != null && !templateId.isBlank() && !templateId.contains("your_");
    }

    private boolean isUserConfigured() {
        String templateId = wechatConfig.getUserStatusTemplateId();
        return hasWechatCredentials() && templateId != null && !templateId.isBlank() && !templateId.contains("your_");
    }

    private boolean hasWechatCredentials() {
        String appid = wechatConfig.getAppid();
        String secret = wechatConfig.getSecret();
        return appid != null && !appid.contains("your_appid")
            && secret != null && !secret.contains("your_app_secret");
    }

    private synchronized String getAccessToken() throws IOException {
        if (accessToken != null && System.currentTimeMillis() < accessTokenExpireAt) return accessToken;
        String url = "https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential"
            + "&appid=" + wechatConfig.getAppid() + "&secret=" + wechatConfig.getSecret();
        String response = get(url);
        JSONObject result = JSON.parseObject(response);
        String token = result.getString("access_token");
        if (token == null) throw new IOException("获取微信 access_token 失败: " + response);
        accessToken = token;
        accessTokenExpireAt = System.currentTimeMillis() + Math.max(result.getLongValue("expires_in") - 300, 60) * 1000;
        return accessToken;
    }

    private JSONObject textValue(String value) {
        JSONObject item = new JSONObject();
        String text = value == null ? "" : value;
        item.put("value", text.length() > 20 ? text.substring(0, 20) : text);
        return item;
    }

    private JSONObject numberValue(String value) {
        JSONObject item = new JSONObject();
        item.put("value", value);
        return item;
    }

    private String get(String url) throws IOException {
        try (Response response = http.newCall(new Request.Builder().url(url).get().build()).execute()) {
            return bodyString(response);
        }
    }

    private String post(String url, String json) throws IOException {
        try (Response response = http.newCall(new Request.Builder().url(url)
            .post(RequestBody.create(json, JSON_MEDIA_TYPE)).build()).execute()) {
            return bodyString(response);
        }
    }

    private String bodyString(Response response) throws IOException {
        ResponseBody body = response.body();
        if (body == null) throw new IOException("微信接口返回空响应");
        return body.string();
    }
}
