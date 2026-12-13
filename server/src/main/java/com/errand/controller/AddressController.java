package com.errand.controller;

import com.errand.common.Result;
import com.errand.entity.UserAddress;
import com.errand.service.AddressService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/addresses")
public class AddressController {

    @Autowired private AddressService addressService;

    @GetMapping
    public Result<List<UserAddress>> list(HttpServletRequest request) {
        return Result.ok(addressService.list(userId(request)));
    }

    @PostMapping
    public Result<UserAddress> create(@RequestBody UserAddress address, HttpServletRequest request) {
        return Result.ok(addressService.create(userId(request), address));
    }

    @PutMapping("/{id}")
    public Result<UserAddress> update(@PathVariable Long id, @RequestBody UserAddress address, HttpServletRequest request) {
        return Result.ok(addressService.update(id, userId(request), address));
    }

    @DeleteMapping("/{id}")
    public Result<?> delete(@PathVariable Long id, HttpServletRequest request) {
        addressService.delete(id, userId(request));
        return Result.ok();
    }

    @PostMapping("/{id}/default")
    public Result<?> setDefault(@PathVariable Long id, HttpServletRequest request) {
        addressService.setDefault(id, userId(request));
        return Result.ok();
    }

    private Long userId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }
}
