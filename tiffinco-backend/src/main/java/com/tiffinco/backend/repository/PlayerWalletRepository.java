package com.tiffinco.backend.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.tiffinco.backend.entity.PlayerWallet;
import jakarta.persistence.LockModeType;

public interface PlayerWalletRepository extends JpaRepository<PlayerWallet, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM PlayerWallet w WHERE w.userId = :userId")
    Optional<PlayerWallet> findByUserIdForUpdate(@Param("userId") String userId);
}
