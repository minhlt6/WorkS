import { createCustomSectionFromPreset, type CvCustomSection } from '@crewlink/maritime-constants';

export const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

export const blankEntry = () => ({
  id: newId('citem'),
  title: '',
  subtitle: '',
  periodText: '',
  descriptionText: '',
});

/** Lấy tiêu đề của mục mẫu nhưng để trống nội dung, tránh đưa thành tích không có thật vào CV. */
export function blankSectionFromPreset(presetId: string): CvCustomSection {
  return { ...createCustomSectionFromPreset(presetId), items: [blankEntry()] };
}
