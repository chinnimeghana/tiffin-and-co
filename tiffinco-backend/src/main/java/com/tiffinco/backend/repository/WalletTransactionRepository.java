package com.tiffinco.backend.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.WalletTransaction;

public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, String> {
    List<WalletTransaction> findByUserIdOrderByCreatedAtDesc(String userId);
    List<WalletTransaction> findAllByOrderByCreatedAtDesc();
    boolean existsByGameSessionId(String gameSessionId);
    boolean existsByOrderIdAndReason(String orderId, String reason);
}
