package com.tiffinco.backend.controller;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.service.AuthHelperService;
import com.tiffinco.backend.service.WalletService;

@RestController
@RequestMapping("/api/game")
public class GameController {

    private final WalletService walletService;
    private final AuthHelperService authHelper;

    public GameController(WalletService walletService, AuthHelperService authHelper) {
        this.walletService = walletService;
        this.authHelper = authHelper;
    }

    @PostMapping("/sessions")
    public Map<String, Object> createSession(Authentication auth) {
        User user = authHelper.requireUser(auth);
        return walletService.startGameSession(user);
    }

    @PostMapping("/sessions/{id}/claim")
    public Map<String, Object> claimSession(
            @PathVariable String id,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        User user = authHelper.requireUser(auth);
        if (body == null || body.get("score") == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "score is required");
        }
        int score;
        try {
            score = Integer.parseInt(body.get("score").toString().trim());
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid score");
        }
        return walletService.claimGameSession(user, id, score);
    }
}
