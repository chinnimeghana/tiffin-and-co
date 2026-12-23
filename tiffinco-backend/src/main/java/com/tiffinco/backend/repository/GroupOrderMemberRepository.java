package com.tiffinco.backend.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.GroupOrderMember;

public interface GroupOrderMemberRepository extends JpaRepository<GroupOrderMember, String> {
    List<GroupOrderMember> findByGroupOrderIdOrderByJoinedAtAsc(String groupOrderId);
    Optional<GroupOrderMember> findByGroupOrderIdAndUserId(String groupOrderId, String userId);
    List<GroupOrderMember> findByUserIdOrderByJoinedAtDesc(String userId);
    boolean existsByGroupOrderIdAndUserId(String groupOrderId, String userId);
}
