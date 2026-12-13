package com.errand.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.errand.common.BizException;
import com.errand.entity.UserAddress;
import com.errand.mapper.UserAddressMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class AddressService {

    @Autowired private UserAddressMapper addressMapper;

    public List<UserAddress> list(Long userId) {
        return addressMapper.selectList(new LambdaQueryWrapper<UserAddress>()
            .eq(UserAddress::getUserId, userId)
            .orderByDesc(UserAddress::getIsDefault)
            .orderByDesc(UserAddress::getLastUsedAt)
            .orderByDesc(UserAddress::getCreatedAt));
    }

    public UserAddress getOwned(Long id, Long userId) {
        UserAddress address = addressMapper.selectOne(new LambdaQueryWrapper<UserAddress>()
            .eq(UserAddress::getId, id)
            .eq(UserAddress::getUserId, userId));
        if (address == null) throw new BizException(404, "地址不存在");
        return address;
    }

    @Transactional
    public UserAddress create(Long userId, UserAddress input) {
        validate(input);
        boolean isFirst = addressMapper.selectCount(new LambdaQueryWrapper<UserAddress>()
            .eq(UserAddress::getUserId, userId)) == 0;
        UserAddress address = new UserAddress();
        address.setUserId(userId);
        copyFields(input, address);
        address.setIsDefault(Boolean.TRUE.equals(input.getIsDefault()) || isFirst);
        if (address.getIsDefault()) clearDefault(userId);
        addressMapper.insert(address);
        return address;
    }

    @Transactional
    public UserAddress update(Long id, Long userId, UserAddress input) {
        validate(input);
        UserAddress address = getOwned(id, userId);
        copyFields(input, address);
        address.setIsDefault(Boolean.TRUE.equals(input.getIsDefault()));
        if (address.getIsDefault()) clearDefault(userId);
        addressMapper.updateById(address);
        return address;
    }

    @Transactional
    public void setDefault(Long id, Long userId) {
        getOwned(id, userId);
        clearDefault(userId);
        int updated = addressMapper.update(null, new LambdaUpdateWrapper<UserAddress>()
            .eq(UserAddress::getId, id)
            .eq(UserAddress::getUserId, userId)
            .set(UserAddress::getIsDefault, true));
        if (updated == 0) throw new BizException(409, "设置默认地址失败，请重试");
    }

    @Transactional
    public void delete(Long id, Long userId) {
        UserAddress address = getOwned(id, userId);
        addressMapper.deleteById(address.getId());
        if (Boolean.TRUE.equals(address.getIsDefault())) {
            List<UserAddress> remaining = list(userId);
            if (!remaining.isEmpty()) setDefault(remaining.get(0).getId(), userId);
        }
    }

    public void markUsed(Long id, Long userId) {
        addressMapper.update(null, new LambdaUpdateWrapper<UserAddress>()
            .eq(UserAddress::getId, id)
            .eq(UserAddress::getUserId, userId)
            .set(UserAddress::getLastUsedAt, LocalDateTime.now()));
    }

    private void clearDefault(Long userId) {
        addressMapper.update(null, new LambdaUpdateWrapper<UserAddress>()
            .eq(UserAddress::getUserId, userId)
            .eq(UserAddress::getIsDefault, true)
            .set(UserAddress::getIsDefault, false));
    }

    private void copyFields(UserAddress input, UserAddress target) {
        target.setContactName(input.getContactName().trim());
        target.setPhone(input.getPhone().trim());
        target.setLabel(input.getLabel() == null || input.getLabel().isBlank() ? "其他" : input.getLabel().trim());
        target.setAddress(input.getAddress().trim());
    }

    private void validate(UserAddress input) {
        if (input.getContactName() == null || input.getContactName().isBlank()) throw new BizException(400, "请填写联系人");
        if (input.getPhone() == null || !input.getPhone().trim().matches("^1\\d{10}$")) throw new BizException(400, "请填写正确的手机号");
        if (input.getAddress() == null || input.getAddress().isBlank()) throw new BizException(400, "请填写校园详细地址");
        if (input.getContactName().trim().length() > 32) throw new BizException(400, "联系人不能超过32个字符");
        if (input.getAddress().trim().length() > 256) throw new BizException(400, "地址不能超过256个字符");
    }
}
