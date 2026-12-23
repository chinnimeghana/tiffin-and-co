package com.tiffinco.backend.controller;

import java.math.BigDecimal;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.WalletService;

@RestController
@RequestMapping("/api/wallet")
public class WalletController {

    private final WalletService walletService;
    private final AuthHelperService authHelper;

    public WalletController(WalletService walletService, AuthHelperService authHelper) {
        this.walletService = walletService;
        this.authHelper = authHelper;
    }

    @GetMapping
    public Map<String, Object> getWallet(Authentication auth) {
        User user = authHelper.requireUser(auth);
        return walletService.getWalletSummary(user);
    }

    @PostMapping("/topup")
    public Map<String, Object> topUp(@RequestBody Map<String, Object> body, Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (body == null || body.get("amount") == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Top-up amount is required");
        }
        BigDecimal amount;
        try {
            amount = new BigDecimal(body.get("amount").toString().trim());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid top-up amount");
        }
        return walletService.topUpCash(user, amount);
    }
}
