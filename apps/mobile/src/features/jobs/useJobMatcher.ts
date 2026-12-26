import { useCallback } from 'react';
import { calculateQualificationMatch, type QualificationMatchResult } from '@crewlink/maritime-constants';
import type { MaritimeJobListingDto } from '@crewlink/shared-types';
import { useAuthStore } from '../../store/auth.store';
import { useSeafarerStore } from '../../store/seafarer.store';

/** Hàm chấm điểm khớp STCW theo hồ sơ hiện tại; trả về null khi người xem không phải thuyền viên. */
export function useJobMatcher(): (job: MaritimeJobListingDto) => QualificationMatchResult | null {
  const isSeafarer = useAuthStore((s) => s.user?.role === 'SEAFARER');
  const currentRankCode = useSeafarerStore((s) => s.currentRankCode);
  const isAvailable = useSeafarerStore((s) => s.isAvailable);
  const readyToJoinDate = useSeafarerStore((s) => s.readyToJoinDate);
  const certificates = useSeafarerStore((s) => s.certificates);
  const seaServices = useSeafarerStore((s) => s.seaServices);

  return useCallback(
    (job) =>
      isSeafarer
        ? calculateQualificationMatch(
            {
              rankCode: job.rankCode,
              vesselTypeCode: job.vesselTypeCode,
              minDwt: job.minDwt,
              minEngineKw: job.minEngineKw,
              minRankExperienceMonths: job.minRankExperienceMonths,
              minVesselTypeExperienceMonths: job.minVesselTypeExperienceMonths ?? 0,
              isUrgent: job.isUrgent,
              estimatedSignOnDate: job.estimatedSignOnDate,
              requiredCertCodes: job.requiredCertCodes,
            },
            {
              currentRankCode,
              isAvailable,
              readyToJoinDate,
              certificates: certificates.map((c) => ({
                certTypeCode: c.certTypeCode,
                expiryDate: c.expiryDate,
              })),
              seaServices,
            },
          )
        : null,
    [certificates, currentRankCode, isAvailable, isSeafarer, readyToJoinDate, seaServices],
  );
}
