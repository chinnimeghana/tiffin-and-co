package com.tiffinco.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.tiffinco.backend.entity.GameSession;
import com.tiffinco.backend.entity.LoyaltyConfig;
import com.tiffinco.backend.entity.PlayerWallet;
import com.tiffinco.backend.entity.User;
import com.tiffinco.backend.entity.WalletTransaction;
import com.tiffinco.backend.repository.GameSessionRepository;
import com.tiffinco.backend.repository.LoyaltyConfigRepository;
import com.tiffinco.backend.repository.PlayerWalletRepository;
import com.tiffinco.backend.repository.UserRepository;
import com.tiffinco.backend.repository.WalletTransactionRepository;

@Service
public class WalletService {

    private final PlayerWalletRepository walletRepo;
    private final WalletTransactionRepository txRepo;
    private final GameSessionRepository gameSessionRepo;
    private final LoyaltyConfigRepository loyaltyConfigRepo;
    private final UserRepository userRepo;

    public WalletService(
            PlayerWalletRepository walletRepo,
            WalletTransactionRepository txRepo,
            GameSessionRepository gameSessionRepo,
            LoyaltyConfigRepository loyaltyConfigRepo,
            UserRepository userRepo) {
        this.walletRepo = walletRepo;
        this.txRepo = txRepo;
        this.gameSessionRepo = gameSessionRepo;
        this.loyaltyConfigRepo = loyaltyConfigRepo;
        this.userRepo = userRepo;
    }

    public LoyaltyConfig getConfig() {
        return loyaltyConfigRepo.findById("default").orElseGet(() -> {
            LoyaltyConfig cfg = new LoyaltyConfig();
            cfg.setId("default");
            return loyaltyConfigRepo.save(cfg);
        });
    }

    @Transactional
    public PlayerWallet getOrCreateWalletForUpdate(User user) {
        return walletRepo.findByUserIdForUpdate(user.getId()).orElseGet(() -> {
            PlayerWallet w = new PlayerWallet();
            w.setUserId(user.getId());
            w.setBalance(user.getCoinBalance() != null ? user.getCoinBalance() : 0);
            w.setCashBalance(BigDecimal.ZERO);
            return walletRepo.save(w);
        });
    }

    @Transactional
    public PlayerWallet getOrCreateWallet(User user) {
        return walletRepo.findById(user.getId()).orElseGet(() -> {
            PlayerWallet w = new PlayerWallet();
            w.setUserId(user.getId());
            w.setBalance(user.getCoinBalance() != null ? user.getCoinBalance() : 0);
            w.setCashBalance(BigDecimal.ZERO);
            return walletRepo.save(w);
        });
    }

    public Map<String, Object> getWalletSummary(User user) {
        PlayerWallet wallet = getOrCreateWallet(user);
        LoyaltyConfig cfg = getConfig();
        List<WalletTransaction> txs = txRepo.findByUserIdOrderByCreatedAtDesc(user.getId());

        int earnedCoins = txs.stream()
                .filter(t -> "COINS".equals(t.getCurrencyType()) && t.getAmount() > 0)
                .mapToInt(WalletTransaction::getAmount)
                .sum();
        int redeemedCoins = txs.stream()
                .filter(t -> "COINS".equals(t.getCurrencyType()) && t.getAmount() < 0)
                .mapToInt(t -> Math.abs(t.getAmount()))
                .sum();

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("coinBalance", wallet.getBalance());
        resp.put("cashBalance", wallet.getCashBalance());
        resp.put("coinsPerRupee", cfg.getCoinsPerRupee());
        resp.put("maxRedemptionPercent", cfg.getMaxRedemptionPercent());
        resp.put("minOrderForRedemption", cfg.getMinOrderForRedemption());
        resp.put("minCoinsToRedeem", cfg.getMinCoinsToRedeem());
        resp.put("totalEarnedCoins", earnedCoins);
        resp.put("totalRedeemedCoins", redeemedCoins);
        resp.put("transactions", txs);
        resp.put("config", cfg);
        return resp;
    }

    @Transactional
    public Map<String, Object> startGameSession(User user) {
        getOrCreateWallet(user);
        GameSession session = new GameSession();
        session.setUserId(user.getId());
        session = gameSessionRepo.save(session);
        LoyaltyConfig cfg = getConfig();

        return Map.of(
                "sessionId", session.getId(),
                "startedAt", session.getStartedAt().toString(),
                "pointsPerCoin", cfg.getPointsPerGameScoreDivisor(),
                "maxCoinsPerRound", cfg.getMaxCoinsPerGameRound(),
                "coinsPerRupee", cfg.getCoinsPerRupee()
        );
    }

    @Transactional
    public Map<String, Object> claimGameSession(User user, String sessionId, int score) {
        if (score < 0 || score > 2000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Game score is outside the allowed range");
        }

        GameSession session = gameSessionRepo.findByIdForUpdate(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Game session not found"));

        if (!session.getUserId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your game session");
        }
        if (session.getClaimedAt() != null || txRepo.existsByGameSessionId(sessionId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Reward for this game session has already been claimed");
        }

        long elapsedSeconds = Duration.between(session.getStartedAt(), LocalDateTime.now()).getSeconds();
        if (elapsedSeconds < 25) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Finish the game round before claiming coins");
        }

        LoyaltyConfig cfg = getConfig();
        int divisor = Math.max(1, cfg.getPointsPerGameScoreDivisor());
        int rawCoins = score / divisor;
        int awardedCoins = Math.min(rawCoins, cfg.getMaxCoinsPerGameRound());

        session.setClaimedAt(LocalDateTime.now());
        session.setFinalScore(score);
        gameSessionRepo.save(session);

        PlayerWallet wallet = getOrCreateWalletForUpdate(user);
        if (awardedCoins > 0) {
            int nextBal = wallet.getBalance() + awardedCoins;
            wallet.setBalance(nextBal);
            walletRepo.save(wallet);

            user.setCoinBalance(nextBal);
            userRepo.save(user);

            WalletTransaction tx = new WalletTransaction();
            tx.setUserId(user.getId());
            tx.setAmount(awardedCoins);
            tx.setReason("GAME_REWARD");
            tx.setTxType("CREDIT");
            tx.setCurrencyType("COINS");
            tx.setDescription("Catch the Coins round (score " + score + ")");
            tx.setBalanceAfter(nextBal);
            tx.setGameSessionId(sessionId);
            txRepo.save(tx);
        }

        return Map.of(
                "sessionId", sessionId,
                "score", score,
                "addedCoins", awardedCoins,
                "coinBalance", wallet.getBalance(),
                "coinsPerRupee", cfg.getCoinsPerRupee()
        );
    }

    @Transactional
    public Map<String, Object> topUpCash(User user, BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.TEN) < 0 || amount.compareTo(BigDecimal.valueOf(10000)) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Top-up amount must be between ₹10 and ₹10,000");
        }
        PlayerWallet wallet = getOrCreateWalletForUpdate(user);
        BigDecimal nextCash = wallet.getCashBalance().add(amount).setScale(2, RoundingMode.HALF_UP);
        wallet.setCashBalance(nextCash);
        walletRepo.save(wallet);

        WalletTransaction tx = new WalletTransaction();
        tx.setUserId(user.getId());
        tx.setAmount(amount.intValue());
        tx.setCashAmount(amount);
        tx.setReason("WALLET_TOPUP");
        tx.setTxType("CREDIT");
        tx.setCurrencyType("INR");
        tx.setDescription("Wallet top-up");
        tx.setBalanceAfter(wallet.getBalance());
        txRepo.save(tx);

        return Map.of(
                "cashBalance", nextCash,
                "coinBalance", wallet.getBalance(),
                "addedAmount", amount
        );
    }

    @Transactional
    public void debitCoinsForOrder(User user, int coins, String orderId, String orderNumber) {
        if (coins <= 0) return;
        if (txRepo.existsByOrderIdAndReason(orderId, "ORDER_REDEMPTION")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Coins already redeemed for this order");
        }
        PlayerWallet wallet = getOrCreateWalletForUpdate(user);
        if (wallet.getBalance() < coins) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient Tiffin Coins balance");
        }
        int nextBal = wallet.getBalance() - coins;
        wallet.setBalance(nextBal);
        walletRepo.save(wallet);

        user.setCoinBalance(nextBal);
        userRepo.save(user);

        WalletTransaction tx = new WalletTransaction();
        tx.setUserId(user.getId());
        tx.setAmount(-coins);
        tx.setReason("ORDER_REDEMPTION");
        tx.setTxType("DEBIT");
        tx.setCurrencyType("COINS");
        tx.setDescription("Redeemed on order " + orderNumber);
        tx.setBalanceAfter(nextBal);
        tx.setOrderId(orderId);
        txRepo.save(tx);
    }

    @Transactional
    public void refundCoinsForOrder(String userId, int coins, String orderId, String orderNumber) {
        if (coins <= 0) return;
        LoyaltyConfig cfg = getConfig();
        if (!cfg.isRefundCoinsOnCancel()) return;
        if (txRepo.existsByOrderIdAndReason(orderId, "ORDER_COIN_REFUND")) return;

        User user = userRepo.findById(userId).orElse(null);
        if (user == null) return;

        PlayerWallet wallet = getOrCreateWalletForUpdate(user);
        int nextBal = wallet.getBalance() + coins;
        wallet.setBalance(nextBal);
        walletRepo.save(wallet);

        user.setCoinBalance(nextBal);
        userRepo.save(user);

        WalletTransaction tx = new WalletTransaction();
        tx.setUserId(userId);
        tx.setAmount(coins);
        tx.setReason("ORDER_COIN_REFUND");
        tx.setTxType("CREDIT");
        tx.setCurrencyType("COINS");
        tx.setDescription("Refunded coins for cancelled order " + orderNumber);
        tx.setBalanceAfter(nextBal);
        tx.setOrderId(orderId);
        txRepo.save(tx);
    }

    @Transactional
    public void debitCashForOrder(User user, BigDecimal amount, String orderId, String orderNumber) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) return;
        if (txRepo.existsByOrderIdAndReason(orderId, "WALLET_PAYMENT")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Wallet already charged for this order");
        }
        PlayerWallet wallet = getOrCreateWalletForUpdate(user);
        if (wallet.getCashBalance().compareTo(amount) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient wallet cash balance");
        }
        wallet.setCashBalance(wallet.getCashBalance().subtract(amount).setScale(2, RoundingMode.HALF_UP));
        walletRepo.save(wallet);

        WalletTransaction tx = new WalletTransaction();
        tx.setUserId(user.getId());
        tx.setAmount(-amount.intValue());
        tx.setCashAmount(amount.negate());
        tx.setReason("WALLET_PAYMENT");
        tx.setTxType("DEBIT");
        tx.setCurrencyType("INR");
        tx.setDescription("Paid order " + orderNumber);
        tx.setBalanceAfter(wallet.getBalance());
        tx.setOrderId(orderId);
        txRepo.save(tx);
    }

    @Transactional
    public void refundCashForOrder(String userId, BigDecimal amount, String orderId, String orderNumber) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) return;
        if (txRepo.existsByOrderIdAndReason(orderId, "ORDER_CASH_REFUND")) return;

        User user = userRepo.findById(userId).orElse(null);
        if (user == null) return;

        PlayerWallet wallet = getOrCreateWalletForUpdate(user);
        wallet.setCashBalance(wallet.getCashBalance().add(amount).setScale(2, RoundingMode.HALF_UP));
        walletRepo.save(wallet);

        WalletTransaction tx = new WalletTransaction();
        tx.setUserId(userId);
        tx.setAmount(amount.intValue());
        tx.setCashAmount(amount);
        tx.setReason("ORDER_CASH_REFUND");
        tx.setTxType("CREDIT");
        tx.setCurrencyType("INR");
        tx.setDescription("Refund for cancelled order " + orderNumber);
        tx.setBalanceAfter(wallet.getBalance());
        tx.setOrderId(orderId);
        txRepo.save(tx);
    }
}
