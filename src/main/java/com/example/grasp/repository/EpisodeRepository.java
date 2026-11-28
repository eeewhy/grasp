package com.example.grasp.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import com.example.grasp.domain.Episode;

public interface EpisodeRepository extends JpaRepository<Episode, Long> {
    List<Episode> findByRunIdAndEpisodeNoIn(Long runId, Collection<Integer> episodeNos);
    List<Episode> findByRunIdOrderByEpisodeNo(Long runId);
    List<Episode> findByRunIdAndSuccessOrderByEpisodeNo(Long runId, boolean success);
    Optional<Episode> findByRunIdAndEpisodeNo(Long runId, Integer episodeNo);
}