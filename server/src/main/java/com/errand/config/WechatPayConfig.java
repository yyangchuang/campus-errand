package com.errand.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Data
@Configuration
@ConfigurationProperties(prefix = "wechat.pay")
public class WechatPayConfig {
    /** 是否启用真实微信支付；关闭时下单走模拟支付 */
    private boolean enabled;
    /** 商户号 */
    private String mchid;
    /** 商户 API 证书序列号 */
    private String serialNo;
    /** APIv3 密钥，用于回调报文解密 */
    private String apiV3Key;
    /** 商户私钥 apiclient_key.pem 路径 */
    private String privateKeyPath;
    /** 微信支付平台公钥或平台证书路径，用于回调验签 */
    private String platformPublicKeyPath;
    /** 支付结果回调地址，必须是 https 公网地址 */
    private String notifyUrl;
}
