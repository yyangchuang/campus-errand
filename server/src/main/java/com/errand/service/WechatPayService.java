package com.errand.service;

import com.alibaba.fastjson.JSON;
import com.alibaba.fastjson.JSONObject;
import com.errand.common.BizException;
import com.errand.config.WechatConfig;
import com.errand.config.WechatPayConfig;
import com.errand.entity.Order;
import com.errand.entity.User;
import lombok.extern.slf4j.Slf4j;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * 微信支付 v3（JSAPI）骨架。
 * 未配置商户信息时 {@link #isEnabled()} 为 false，下单仍走模拟支付；
 * 填入商户号、证书序列号、APIv3 密钥与私钥路径后即可启用真实支付。
 */
@Slf4j
@Service
public class WechatPayService {
    private static final String API_BASE = "https://api.mch.weixin.qq.com";
    private static final MediaType JSON_MEDIA_TYPE = MediaType.get("application/json; charset=utf-8");

    @Autowired private WechatConfig wechatConfig;
    @Autowired private WechatPayConfig payConfig;

    private final OkHttpClient http = new OkHttpClient.Builder()
        .connectTimeout(Duration.ofSeconds(10))
        .readTimeout(Duration.ofSeconds(15))
        .build();

    private PrivateKey merchantPrivateKey;
    private PublicKey platformPublicKey;

    public boolean isEnabled() {
        return payConfig.isEnabled()
            && isFilled(payConfig.getMchid())
            && isFilled(payConfig.getSerialNo())
            && isFilled(payConfig.getApiV3Key())
            && isFilled(payConfig.getPrivateKeyPath())
            && isFilled(payConfig.getPlatformPublicKeyPath())
            && isFilled(payConfig.getNotifyUrl())
            && isFilled(wechatConfig.getAppid());
    }

    /** JSAPI 下单，返回可直接交给 wx.requestPayment 的参数 */
    public Map<String, String> prepay(Order order, User payer) {
        requireEnabled();
        if (payer == null || !isFilled(payer.getOpenid())) {
            throw new BizException(400, "缺少用户 openid，无法发起微信支付");
        }

        JSONObject body = new JSONObject();
        body.put("appid", wechatConfig.getAppid());
        body.put("mchid", payConfig.getMchid());
        body.put("description", "校园跑腿 " + order.getStationName());
        body.put("out_trade_no", order.getId());
        body.put("notify_url", payConfig.getNotifyUrl());
        body.put("amount", amountOf(order));
        JSONObject payerObj = new JSONObject();
        payerObj.put("openid", payer.getOpenid());
        body.put("payer", payerObj);

        JSONObject result = call("POST", "/v3/pay/transactions/jsapi", body.toJSONString());
        String prepayId = result.getString("prepay_id");
        if (!isFilled(prepayId)) throw new BizException(502, "微信下单失败：未返回 prepay_id");

        String timeStamp = String.valueOf(System.currentTimeMillis() / 1000);
        String nonceStr = UUID.randomUUID().toString().replace("-", "");
        String packageValue = "prepay_id=" + prepayId;
        String paySign = sign(wechatConfig.getAppid() + "\n" + timeStamp + "\n" + nonceStr + "\n" + packageValue + "\n");

        Map<String, String> params = new LinkedHashMap<>();
        params.put("appId", wechatConfig.getAppid());
        params.put("timeStamp", timeStamp);
        params.put("nonceStr", nonceStr);
        params.put("package", packageValue);
        params.put("signType", "RSA");
        params.put("paySign", paySign);
        return params;
    }

    /** 校验并解密支付结果回调，返回 out_trade_no / transaction_id / trade_state / amount_total */
    public Map<String, Object> parseNotify(Map<String, String> headers, String body) {
        requireEnabled();
        String timestamp = headers.get("wechatpay-timestamp");
        String nonce = headers.get("wechatpay-nonce");
        String signature = headers.get("wechatpay-signature");
        if (!isFilled(timestamp) || !isFilled(nonce) || !isFilled(signature)) {
            throw new BizException(401, "微信支付回调缺少验签头");
        }
        String message = timestamp + "\n" + nonce + "\n" + body + "\n";
        if (!verify(message, signature)) throw new BizException(401, "微信支付回调验签失败");

        JSONObject payload = JSON.parseObject(body);
        JSONObject resource = payload.getJSONObject("resource");
        if (resource == null) throw new BizException(400, "微信支付回调缺少 resource");

        JSONObject data = JSON.parseObject(decrypt(resource));
        JSONObject amount = data.getJSONObject("amount");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("outTradeNo", data.getString("out_trade_no"));
        result.put("transactionId", data.getString("transaction_id"));
        result.put("tradeState", data.getString("trade_state"));
        result.put("amountTotal", amount == null ? 0 : amount.getIntValue("total"));
        return result;
    }

    /** 原路全额退款 */
    public void refund(Order order, String reason) {
        requireEnabled();
        JSONObject body = new JSONObject();
        body.put("out_trade_no", order.getId());
        body.put("out_refund_no", "R" + order.getId());
        if (isFilled(reason)) body.put("reason", reason);
        JSONObject amount = new JSONObject();
        amount.put("refund", yuanToFen(order.getTotal()));
        amount.put("total", yuanToFen(order.getTotal()));
        amount.put("currency", "CNY");
        body.put("amount", amount);
        call("POST", "/v3/refund/domestic/refunds", body.toJSONString());
    }

    private JSONObject amountOf(Order order) {
        JSONObject amount = new JSONObject();
        amount.put("total", yuanToFen(order.getTotal()));
        amount.put("currency", "CNY");
        return amount;
    }

    private int yuanToFen(BigDecimal yuan) {
        return yuan == null ? 0 : yuan.multiply(BigDecimal.valueOf(100)).intValue();
    }

    private JSONObject call(String method, String path, String body) {
        String url = API_BASE + path;
        Request.Builder builder = new Request.Builder()
            .url(url)
            .header("Authorization", authorization(method, path, body))
            .header("Accept", "application/json")
            .header("Content-Type", "application/json");
        if ("GET".equals(method)) {
            builder.get();
        } else {
            builder.post(RequestBody.create(body, JSON_MEDIA_TYPE));
        }
        try (Response response = http.newCall(builder.build()).execute()) {
            String text = response.body() == null ? "" : response.body().string();
            if (!response.isSuccessful()) {
                log.warn("微信支付接口失败 {} {}: {}", method, path, text);
                throw new BizException(502, "微信支付接口返回异常：" + response.code());
            }
            return text.isBlank() ? new JSONObject() : JSON.parseObject(text);
        } catch (IOException e) {
            throw new BizException(502, "调用微信支付接口失败：" + e.getMessage());
        }
    }

    private String authorization(String method, String path, String body) {
        String nonce = UUID.randomUUID().toString().replace("-", "");
        String timestamp = String.valueOf(System.currentTimeMillis() / 1000);
        String message = method + "\n" + path + "\n" + timestamp + "\n" + nonce + "\n" + body + "\n";
        return "WECHATPAY2-SHA256-RSA2048 mchid=\"" + payConfig.getMchid()
            + "\",nonce_str=\"" + nonce
            + "\",signature=\"" + sign(message)
            + "\",timestamp=\"" + timestamp
            + "\",serial_no=\"" + payConfig.getSerialNo() + "\"";
    }

    private String sign(String message) {
        try {
            Signature signer = Signature.getInstance("SHA256withRSA");
            signer.initSign(merchantKey());
            signer.update(message.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(signer.sign());
        } catch (Exception e) {
            throw new BizException(500, "微信支付签名失败：" + e.getMessage());
        }
    }

    private boolean verify(String message, String signature) {
        try {
            Signature verifier = Signature.getInstance("SHA256withRSA");
            verifier.initVerify(platformKey());
            verifier.update(message.getBytes(StandardCharsets.UTF_8));
            return verifier.verify(Base64.getDecoder().decode(signature));
        } catch (Exception e) {
            log.warn("微信支付回调验签异常: {}", e.getMessage());
            return false;
        }
    }

    private String decrypt(JSONObject resource) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            SecretKeySpec key = new SecretKeySpec(payConfig.getApiV3Key().getBytes(StandardCharsets.UTF_8), "AES");
            String nonce = resource.getString("nonce");
            String associated = resource.getString("associated_data");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, nonce.getBytes(StandardCharsets.UTF_8)));
            if (isFilled(associated)) cipher.updateAAD(associated.getBytes(StandardCharsets.UTF_8));
            byte[] plain = cipher.doFinal(Base64.getDecoder().decode(resource.getString("ciphertext")));
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new BizException(500, "微信支付回调解密失败：" + e.getMessage());
        }
    }

    private PrivateKey merchantKey() {
        if (merchantPrivateKey != null) return merchantPrivateKey;
        try {
            String pem = Files.readString(Paths.get(payConfig.getPrivateKeyPath()));
            String base64 = pem.replace("-----BEGIN PRIVATE KEY-----", "")
                .replace("-----END PRIVATE KEY-----", "")
                .replaceAll("\\s", "");
            merchantPrivateKey = KeyFactory.getInstance("RSA")
                .generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(base64)));
            return merchantPrivateKey;
        } catch (Exception e) {
            throw new BizException(500, "读取商户私钥失败：" + e.getMessage());
        }
    }

    private PublicKey platformKey() {
        if (platformPublicKey != null) return platformPublicKey;
        try {
            String pem = Files.readString(Paths.get(payConfig.getPlatformPublicKeyPath()));
            if (pem.contains("BEGIN CERTIFICATE")) {
                String base64 = pem.replace("-----BEGIN CERTIFICATE-----", "")
                    .replace("-----END CERTIFICATE-----", "")
                    .replaceAll("\\s", "");
                CertificateFactory factory = CertificateFactory.getInstance("X.509");
                X509Certificate cert = (X509Certificate) factory.generateCertificate(
                    new ByteArrayInputStream(Base64.getDecoder().decode(base64)));
                platformPublicKey = cert.getPublicKey();
            } else {
                String base64 = pem.replace("-----BEGIN PUBLIC KEY-----", "")
                    .replace("-----END PUBLIC KEY-----", "")
                    .replaceAll("\\s", "");
                platformPublicKey = KeyFactory.getInstance("RSA")
                    .generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(base64)));
            }
            return platformPublicKey;
        } catch (Exception e) {
            throw new BizException(500, "读取微信支付平台公钥失败：" + e.getMessage());
        }
    }

    private void requireEnabled() {
        if (!isEnabled()) throw new BizException(503, "微信支付未配置，请先在 application.yml 填写商户信息");
    }

    private boolean isFilled(String value) {
        return value != null && !value.isBlank() && !value.contains("your_");
    }
}
