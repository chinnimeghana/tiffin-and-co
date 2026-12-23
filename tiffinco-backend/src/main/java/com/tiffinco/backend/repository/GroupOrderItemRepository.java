package com.tiffinco.backend.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import com.tiffinco.backend.entity.GroupOrderItem;

public interface GroupOrderItemRepository extends JpaRepository<GroupOrderItem, String> {
    List<GroupOrderItem> findByGroupOrderMemberIdOrderByCreatedAtAsc(String groupOrderMemberId);
    List<GroupOrderItem> findByGroupOrderMemberIdIn(List<String> memberIds);
}
