package com.tiffinco.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.tiffinco.backend.entity.GameSession;
import jakarta.persistence.LockModeType;

public interface GameSessionRepository extends JpaRepository<GameSession, String> {
    List<GameSession> findByUserIdOrderByStartedAtDesc(String userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT g FROM GameSession g WHERE g.id = :id")
    Optional<GameSession> findByIdForUpdate(@Param("id") String id);
}
