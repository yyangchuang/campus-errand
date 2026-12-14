package com.errand.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.errand.common.BizException;
import com.errand.dto.req.CreateOrderReq;
import com.errand.entity.*;
import com.errand.mapper.*;
import com.errand.mapper.ExpressPackageMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Slf4j
@Service
public class OrderService {

    @Autowired private OrderMapper orderMapper;
    @Autowired private ExpressPackageMapper expressPackageMapper;
    @Autowired private OrderTimelineMapper timelineMapper;
    @Autowired private UserMapper userMapper;
    @Autowired private StationMapper stationMapper;
    @Autowired private AddressService addressService;
    @Autowired private NotificationService notificationService;
    @Autowired private WechatSubscribeService wechatSubscribeService;
    @Autowired private RatingService ratingService;
    @Autowired private WechatPayService wechatPayService;

    @Transactional
    public Order create(Long userId, CreateOrderReq req) {
        Order o = new Order();
        o.setId(generateOrderId());
        o.setUserId(userId);
        o.setStationId(req.getStationId());
        o.setStationName(req.getStationName());
        String addr = req.getStationAddr();
        if (addr == null || addr.isBlank()) {
            Station s = stationMapper.selectById(req.getStationId());
            if (s != null && s.getAddr() != null) addr = s.getAddr();
        }
        o.setStationAddr(addr);
        UserAddress address = req.getAddressId() != null ? addressService.getOwned(req.getAddressId(), userId) : null;
        if (address != null) {
            o.setAddressId(address.getId());
            o.setContactName(address.getContactName());
            o.setContactPhone(address.getPhone());
            o.setAddressLabel(address.getLabel());
            o.setAddress(address.getAddress());
        } else {
            if (!req.getContactPhone().trim().matches("^1\\d{10}$")) throw new BizException(400, "请填写正确的手机号");
            o.setContactName(req.getContactName().trim());
            o.setContactPhone(req.getContactPhone().trim());
            o.setAddressLabel(req.getAddressLabel() == null || req.getAddressLabel().isBlank() ? "其他" : req.getAddressLabel().trim());
            o.setAddress(req.getAddress().trim());
        }
        o.setNote(req.getNote());
        o.setTotal(req.getTotal());
        o.setStatus("pending");
        o.setTakeMode("assign");
        if (wechatPayService.isEnabled()) {
            // 真实支付：下单后待支付，支付回调成功才进入派单池
            o.setPaid(false);
            o.setPayMethod(null);
        } else {
            // 未接入微信支付：模拟支付，下单即视为已付款
            o.setPaid(true);
            o.setPaidAt(LocalDateTime.now());
            o.setPayMethod("mock");
        }
        o.setRefunded(false);
        orderMapper.insert(o);
        if (address != null) addressService.markUsed(address.getId(), userId);

        for (CreateOrderReq.PackageItem p : req.getPackages()) {
            ExpressPackage pkg = new ExpressPackage();
            pkg.setOrderId(o.getId());
            pkg.setExpress(p.getExpress());
            pkg.setCode(p.getCode());
            pkg.setTail(p.getTail());
            pkg.setPtype(p.getPtype());
            pkg.setPrice(p.getPrice());
            pkg.setName(p.getName());
            expressPackageMapper.insert(pkg);
        }

        addTimeline(o.getId(), "pending", "订单已发布");
        return orderMapper.selectById(o.getId());
    }

    /** 发起微信支付（JSAPI），返回 wx.requestPayment 参数 */
    public Map<String, String> prepay(String orderId, Long userId) {
        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");
        if (!Objects.equals(o.getUserId(), userId)) throw new BizException(403, "无权支付该订单");
        if (Boolean.TRUE.equals(o.getPaid())) throw new BizException(400, "订单已支付");
        if ("cancelled".equals(o.getStatus())) throw new BizException(400, "订单已取消");
        return wechatPayService.prepay(o, userMapper.selectById(userId));
    }

    /** 支付回调落库，重复回调幂等 */
    @Transactional
    public void markPaid(String orderId, String transactionId) {
        if (orderId == null || orderId.isBlank()) return;
        Order o = orderMapper.selectById(orderId);
        if (o == null) {
            log.warn("支付回调找不到订单: {}", orderId);
            return;
        }
        int updated = orderMapper.update(null, new LambdaUpdateWrapper<Order>()
            .eq(Order::getId, orderId)
            .eq(Order::getPaid, false)
            .set(Order::getPaid, true)
            .set(Order::getPaidAt, LocalDateTime.now())
            .set(Order::getPayMethod, "wechat"));
        if (updated == 0) return;

        log.info("订单支付成功 orderId={} transactionId={}", orderId, transactionId);
        o.setPaid(true);
        addTimeline(orderId, "paid", "支付成功，订单已进入派单池");
        notificationService.notifyOrderUser(o, "paid", "支付成功", "订单已进入派单池，管理员将尽快指派跑腿员");
    }

    public List<Order> getPending() {
        return orderMapper.selectList(
            new LambdaQueryWrapper<Order>()
                .eq(Order::getStatus, "pending")
                .eq(Order::getPaid, true)
                .orderByDesc(Order::getUpdatedAt)
        );
    }

    public List<Order> getAll() {
        return orderMapper.selectList(
            new LambdaQueryWrapper<Order>().orderByDesc(Order::getCreatedAt)
        );
    }

    public List<User> getRunners() {
        return userMapper.selectList(
            new LambdaQueryWrapper<User>()
                .eq(User::getRole, "runner")
                .orderByAsc(User::getId)
        );
    }

    public List<Order> getByUser(Long userId) {
        return orderMapper.selectList(
            new LambdaQueryWrapper<Order>()
                .eq(Order::getUserId, userId)
                .orderByDesc(Order::getCreatedAt)
        );
    }

    public List<Order> getByRunner(Long runnerId) {
        return orderMapper.selectList(
            new LambdaQueryWrapper<Order>()
                .eq(Order::getRunnerId, runnerId)
                .orderByDesc(Order::getCreatedAt)
        );
    }

    public Map<String, Object> getDetail(String orderId, Long viewerId, String viewerRole) {
        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");

        boolean isAdmin = "admin".equals(viewerRole);
        boolean isPublisher = Objects.equals(o.getUserId(), viewerId);
        boolean isAssignedRunner = "runner".equals(viewerRole) && Objects.equals(o.getRunnerId(), viewerId);
        if (!isAdmin && !isPublisher && !isAssignedRunner) throw new BizException(403, "无权查看该订单");

        List<ExpressPackage> packages = expressPackageMapper.selectList(
            new LambdaQueryWrapper<ExpressPackage>().eq(ExpressPackage::getOrderId, orderId)
        );
        if (!isAdmin && !isAssignedRunner) {
            for (ExpressPackage pkg : packages) {
                pkg.setCode(null);
                pkg.setTail(null);
            }
        }

        List<OrderTimeline> timeline = timelineMapper.selectList(
            new LambdaQueryWrapper<OrderTimeline>()
                .eq(OrderTimeline::getOrderId, orderId)
                .orderByAsc(OrderTimeline::getCreatedAt)
        );

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("order", o);
        result.put("packages", packages);
        result.put("timeline", timeline);
        result.put("rating", ratingService.getByOrder(orderId));

        User publisher = userMapper.selectById(o.getUserId());
        if (publisher != null) {
            result.put("publisherName", publisher.getNickname());
            result.put("publisherPhone", publisher.getPhone());
        }
        if (o.getRunnerId() != null) {
            User runner = userMapper.selectById(o.getRunnerId());
            if (runner != null) {
                result.put("runnerName", runner.getNickname());
                result.put("runnerPhone", runner.getPhone());
                result.put("runnerRating", runner.getRating());
                result.put("runnerRatingCount", runner.getRatingCount());
            }
        }
        return result;
    }

    @Transactional
    public void assign(String orderId, Long runnerId, Long adminId) {
        User admin = userMapper.selectById(adminId);
        if (admin == null || !"admin".equals(admin.getRole())) throw new BizException(403, "仅管理员可派单");
        User runner = userMapper.selectById(runnerId);
        if (runner == null || !"runner".equals(runner.getRole())) throw new BizException(400, "跑腿员不存在或不可用");

        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");
        if (!"pending".equals(o.getStatus())) throw new BizException(400, "仅待派单订单可派单");

        int updated = orderMapper.update(null, new LambdaUpdateWrapper<Order>()
            .eq(Order::getId, orderId)
            .eq(Order::getStatus, "pending")
            .set(Order::getStatus, "accepted")
            .set(Order::getRunnerId, runnerId)
            .set(Order::getTakeMode, "assign"));
        if (updated == 0) throw new BizException(409, "订单状态已变化，请刷新后重试");

        o.setStatus("accepted");
        o.setRunnerId(runnerId);
        o.setTakeMode("assign");
        addTimeline(orderId, "accepted", "管理员 " + admin.getNickname() + " 派单给 " + runner.getNickname());
        notificationService.notifyOrderUser(o, "accepted", "订单已派单", "跑腿员 " + runner.getNickname() + " 将尽快取件");
        wechatSubscribeService.sendDispatchMessage(runner, o);
    }

    @Transactional
    public void returnOrder(String orderId, Long runnerId) {
        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");
        if (!"accepted".equals(o.getStatus())) throw new BizException(400, "仅已派单且未取件的订单可退单");
        if (!Objects.equals(runnerId, o.getRunnerId())) throw new BizException(403, "仅本单跑腿员可退单");

        int updated = orderMapper.update(null, new LambdaUpdateWrapper<Order>()
            .eq(Order::getId, orderId)
            .eq(Order::getStatus, "accepted")
            .eq(Order::getRunnerId, runnerId)
            .set(Order::getStatus, "pending")
            .set(Order::getRunnerId, null)
            .set(Order::getTakeMode, "assign"));
        if (updated == 0) throw new BizException(409, "订单状态已变化，请刷新后重试");

        User runner = userMapper.selectById(runnerId);
        String runnerName = runner != null ? runner.getNickname() : "跑腿员";
        o.setStatus("pending");
        o.setRunnerId(null);
        addTimeline(orderId, "returned", "跑腿员 " + runnerName + " 已退单，订单退回待派单池");
        notificationService.notifyOrderUser(o, "returned", "订单等待重新派单", "原跑腿员已退单，管理员会重新安排");
    }

    @Transactional
    public void pickup(String orderId, Long runnerId) {
        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");
        if (!"accepted".equals(o.getStatus())) throw new BizException(400, "状态不允许");
        if (!runnerId.equals(o.getRunnerId())) throw new BizException(403, "无权操作");

        int updated = orderMapper.update(null, new LambdaUpdateWrapper<Order>()
            .eq(Order::getId, orderId)
            .eq(Order::getStatus, "accepted")
            .eq(Order::getRunnerId, runnerId)
            .set(Order::getStatus, "delivering"));
        if (updated == 0) throw new BizException(409, "订单状态已变化，请刷新后重试");
        o.setStatus("delivering");
        addTimeline(orderId, "delivering", "跑腿员已取件，开始运送");
        notificationService.notifyOrderUser(o, "delivering", "包裹已取件", "跑腿员正在送往你的送达地址");
    }

    @Transactional
    public void deliver(String orderId, Long runnerId, String proof) {
        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");
        if (!"delivering".equals(o.getStatus())) throw new BizException(400, "状态不允许");
        if (!runnerId.equals(o.getRunnerId())) throw new BizException(403, "无权操作");

        int updated = orderMapper.update(null, new LambdaUpdateWrapper<Order>()
            .eq(Order::getId, orderId)
            .eq(Order::getStatus, "delivering")
            .eq(Order::getRunnerId, runnerId)
            .set(Order::getStatus, "delivered")
            .set(Order::getDeliveryProof, proof)
            .set(Order::getDeliveredAt, LocalDateTime.now()));
        if (updated == 0) throw new BizException(409, "订单状态已变化，请勿重复送达");
        o.setStatus("delivered");
        addTimeline(orderId, "delivered", "跑腿员已送达");
        notificationService.notifyOrderUser(o, "delivered", "订单已送达", "请检查包裹，确认无误后签收");
    }

    @Transactional
    public void confirm(String orderId, Long userId) {
        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");
        if (!"delivered".equals(o.getStatus())) throw new BizException(400, "状态不允许");
        if (!userId.equals(o.getUserId())) throw new BizException(403, "无权操作");

        int updated = orderMapper.update(null, new LambdaUpdateWrapper<Order>()
            .eq(Order::getId, orderId)
            .eq(Order::getStatus, "delivered")
            .set(Order::getStatus, "completed"));
        if (updated == 0) throw new BizException(409, "订单状态已变化，请勿重复签收");
        o.setStatus("completed");
        addTimeline(orderId, "completed", "发单用户已确认签收");
        notificationService.notifyOrderUser(o, "completed", "订单已完成", "感谢使用校园跑腿，欢迎评价本次服务");
    }

    @Transactional
    public void cancel(String orderId, Long userId, String role) {
        Order o = orderMapper.selectById(orderId);
        if (o == null) throw new BizException(404, "订单不存在");
        if (!"pending".equals(o.getStatus()) && !"accepted".equals(o.getStatus()))
            throw new BizException(400, "取件后订单不可取消");

        boolean isAdmin = "admin".equals(role);
        boolean canCancel = userId.equals(o.getUserId()) || isAdmin;
        if (!canCancel) throw new BizException(403, "无权取消");

        boolean shouldRefund = Boolean.TRUE.equals(o.getPaid()) && !Boolean.TRUE.equals(o.getRefunded());
        if (shouldRefund && wechatPayService.isEnabled()) {
            // 真实支付退款：失败会抛出异常，订单保持原状态，避免标记已退款但钱未退
            wechatPayService.refund(o, "用户取消订单");
        }
        LambdaUpdateWrapper<Order> update = new LambdaUpdateWrapper<Order>()
            .eq(Order::getId, orderId)
            .in(Order::getStatus, "pending", "accepted")
            .set(Order::getStatus, "cancelled");
        if (shouldRefund) {
            update.set(Order::getRefunded, true).set(Order::getRefundAt, LocalDateTime.now());
        }
        int updated = orderMapper.update(null, update);
        if (updated == 0) throw new BizException(409, "订单状态已变化，请刷新后重试");
        o.setStatus("cancelled");
        o.setRefunded(shouldRefund);
        String operator = isAdmin ? "管理员" : "发单人";
        addTimeline(orderId, "cancelled", operator + "已取消订单" + (shouldRefund ? "，已全额退款" : ""));
        notificationService.notifyOrderUser(o, "cancelled", shouldRefund ? "订单已取消，退款已发起" : "订单已取消", shouldRefund ? "已付款金额将按原支付渠道退回" : "订单已关闭");
    }

    public Map<String, Object> getIncome(Long runnerId, String period) {
        List<Order> all = orderMapper.selectList(
            new LambdaQueryWrapper<Order>()
                .eq(Order::getRunnerId, runnerId)
                .eq(Order::getStatus, "completed")
                .isNotNull(Order::getDeliveredAt)
                .orderByDesc(Order::getDeliveredAt)
        );

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime start;
        if ("week".equals(period)) {
            start = now.with(java.time.DayOfWeek.MONDAY).truncatedTo(ChronoUnit.DAYS);
        } else if ("month".equals(period)) {
            start = now.withDayOfMonth(1).truncatedTo(ChronoUnit.DAYS);
        } else {
            start = LocalDateTime.of(2000, 1, 1, 0, 0);
        }

        List<Order> filtered = new ArrayList<>();
        for (Order o : all) {
            if (o.getDeliveredAt() != null && !o.getDeliveredAt().isBefore(start)) {
                filtered.add(o);
            }
        }

        BigDecimal total = filtered.stream()
            .map(Order::getTotal)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("period", period);
        r.put("orderCount", filtered.size());
        r.put("totalIncome", total);
        r.put("orders", filtered);
        return r;
    }

    private void addTimeline(String orderId, String status, String remark) {
        OrderTimeline t = new OrderTimeline();
        t.setOrderId(orderId);
        t.setStatus(status);
        t.setRemark(remark);
        timelineMapper.insert(t);
    }

    private String generateOrderId() {
        LocalDateTime now = LocalDateTime.now();
        String base = "E" + now.getYear()
            + String.format("%02d", now.getMonthValue())
            + String.format("%02d", now.getDayOfMonth())
            + String.format("%02d", now.getHour())
            + String.format("%02d", now.getMinute());
        return base + String.format("%03d", new Random().nextInt(1000));
    }
}
